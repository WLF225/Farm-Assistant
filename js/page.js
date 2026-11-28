const WEEKDAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const MONTHS = ["كانون الثاني", "شباط", "آذار", "نيسان", "أيار", "حزيران",
                "تموز", "آب", "أيلول", "تشرين الأول", "تشرين الثاني", "كانون الأول"];
const LABELS = { good: "مناسب", ok: "مقبول", avoid: "تجنّبه" };

const toDate = (iso) => new Date(iso + "T00:00:00");
const weekday = (iso) => WEEKDAYS[toDate(iso).getDay()];
const dateText = (iso) => `${toDate(iso).getDate()} ${MONTHS[toDate(iso).getMonth()]}`;
const monthYear = (iso) => `${MONTHS[toDate(iso).getMonth()]} ${toDate(iso).getFullYear()}`;
const number = (x) => String(Math.round(x * 10) / 10);
const kmh = (wind) => `${Math.round(wind)} كم/س`;

function windWords(wind) {
  if (wind <= 15) return "الريح خفيفة";
  if (wind <= 25) return "الريح معتدلة";
  return "الريح قوية";
}

function reason(day) {
  const parts = [];
  if (day.rain_chance <= 10 && day.rain_mm < 0.5) {
    parts.push("بلا مطر");
  } else {
    parts.push(`احتمال مطر ${number(day.rain_chance)}%`);
  }
  parts.push(`${windWords(day.wind)} ${kmh(day.wind)}`);
  if (day.tmin !== null) {
    parts.push(`والحرارة بين ${Math.round(day.tmin)}° و${Math.round(day.tmax)}°`);
  }
  return parts.join("، ");
}

function temperatures(day) {
  if (day.tmin === null) {
    return "؟";
  }
  return `${Math.round(day.tmin)}°–${Math.round(day.tmax)}°`;
}

// Cleans up a place name by removing empty and numeric parts
function tidyPlace(place) {
  return place.split(/[,،]/).map((part) => part.trim()).filter((part) => part && !/^\d+$/.test(part)).join("، ");
}

function mapUrl(lat, lon) {
  const box = `${lon - 0.03},${lat - 0.02},${lon + 0.03},${lat + 0.02}`;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${box}&layer=mapnik&marker=${lat},${lon}`;
}

// ---------- search box ----------

const byId = (id) => document.getElementById(id);
const input = byId("village");
const button = byId("check");
const statusLine = byId("status");
const typedText = () => input.value.trim();
let suggestions = [];

const suggestionText = (v) => `${v.name}، ${v.area}`;

function pickedSuggestion() {
  return suggestions.find((v) => suggestionText(v) === typedText());
}

// picking from the list also fires "input"
input.addEventListener("input", async () => {
  if (pickedSuggestion()) {
    checkVillage();
    return;
  }
  const typed = typedText();
  if (typed.length < 2) return;
  let found = [];
  try {
    found = await suggestVillages(typed);
  } catch {
    // no suggestions; the Check button still works
  }
  if (typed !== typedText()) return; // they kept typing
  suggestions = found;
  byId("suggestions").replaceChildren(...suggestions.map((v) => new Option(suggestionText(v))));
});

byId("search-form").addEventListener("submit", (event) => {
  event.preventDefault();
  checkVillage();
});

// ---------- the report ----------

function setStatus(text, isError = false) {
  statusLine.textContent = text;
  if (isError) {// same columns as the table header in index.html

    statusLine.className = "error";
  } else {
    statusLine.className = "";
  }
}

// a picked suggestion skips Nominatim
async function checkVillage() {
  const text = typedText();
  const picked = pickedSuggestion();
  if (!picked && text.length < 2) return;
  setStatus("جارٍ التحميل...");
  button.disabled = true;
  try {
    let place = { name: text, lat: picked?.lat, lon: picked?.lon, otherMatches: 0 };
    if (!picked) {
      const places = await findPlaces(text);
      if (places.length === 0) {
        setStatus("لم نجد القرية. جرّب كتابة الاسم بطريقة أخرى، أو اختره من القائمة.", true);
        return;
      }
      const first = places[0];
      place = { name: first.display_name, lat: Number(first.lat), lon: Number(first.lon), otherMatches: places.length - 1 };
    }
    fillPage(place, scoreDays(await forecast(place.lat, place.lon)));
    setStatus("");
  } catch (error) {
    // fetch throws TypeError when offline
    let message = "حدث خطأ أثناء جلب التوقعات. حاول مرة أخرى بعد قليل.";
    if (error instanceof TypeError) {
      message = "تعذّر الاتصال. تأكّد من الإنترنت وحاول مرة أخرى.";
    }
    setStatus(message, true);
  } finally {
    button.disabled = false;
  }
}

function fillPage(place, days) {
  const best = bestDay(days);
  byId("place").textContent = tidyPlace(place.name);
  byId("place").hidden = false;
  byId("hint").hidden = place.otherMatches === 0;

  if (best.label === "avoid") {
    byId("best-label").textContent = "لا يوجد يوم مريح للقطف هذا الأسبوع، وهذا أخفّها";
  } else {
    byId("best-label").textContent = "أفضل يوم للقطف";
  }
  byId("best-weekday").textContent = weekday(best.date);
  byId("best-number").textContent = toDate(best.date).getDate();
  byId("best-month").textContent = monthYear(best.date);
  byId("best-reason").textContent = reason(best);
  const score = byId("best-score");
  score.textContent = `${best.score} من 100، ${LABELS[best.label]}`;
  score.className = `sheet-score ${best.label}`;

  byId("map").src = mapUrl(place.lat, place.lon);
  byId("coords").textContent = `${place.lat.toFixed(3)}, ${place.lon.toFixed(3)}`;
  const chartLabels = days.map((day) => `${weekday(day.date)} ${toDate(day.date).getDate()}`);
  byId("chart").src = chartUrl(days, chartLabels, "png");

  const rainTotal = days.reduce((sum, day) => sum + day.rain_mm, 0);
  const windiest = days.reduce((a, b) => {
    if (b.wind > a.wind) {
      return b;
    }
    return a;
  });
  byId("rain-total").textContent = `${number(rainTotal)} ملم`;
  byId("wind-max").textContent = kmh(windiest.wind);
  byId("wind-day").textContent = weekday(windiest.date);

  byId("days").replaceChildren(...days.map((day) => tableRow(day, day.date === best.date)));

  for (const format of ["png", "pdf", "svg"]) {
    byId(`download-${format}`).href = chartUrl(days, chartLabels, format);
  }
  for (const format of ["xlsx", "csv"]) {
    byId(`download-${format}`).href = forecastUrl(place.lat, place.lon, format);
  }
  byId("results").hidden = false;
}

// same columns as the table header in index.html
function tableRow(day, isBest) {
  const row = document.createElement("tr");
  let dayClass = "";
  if (isBest) {
    dayClass = "best";
  }
  addCell(row, "اليوم", weekday(day.date), dayClass);
  addCell(row, "التاريخ", dateText(day.date));
  addCell(row, "الدرجة", String(day.score), day.label);
  addCell(row, "الحالة", LABELS[day.label], day.label);
  addCell(row, "المطر", `${number(day.rain_chance)}%، ${number(day.rain_mm)} مم`);
  addCell(row, "الريح", kmh(day.wind));
  addCell(row, "الحرارة", temperatures(day));
  if (isBest) {
    const tag = document.createElement("span");
    tag.className = "best-tag";
    tag.textContent = "الأفضل";
    row.cells[0].append(tag);
  }
  return row;
}

function addCell(row, label, text, className = "") {
  const cell = row.insertCell();
  cell.dataset.label = label;
  cell.textContent = text;
  cell.className = className;
}

// ---------- downloads ----------

// other sites' links ignore "download", so fetch first
document.querySelectorAll("a[download]").forEach((link) => {
  link.addEventListener("click", async (event) => {
    event.preventDefault();
    const file = await (await fetch(link.href)).blob();
    const save = document.createElement("a");
    save.href = URL.createObjectURL(file);
    save.download = link.getAttribute("download");
    save.click();
  });
});
