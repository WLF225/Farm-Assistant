// The method used to call web services
async function getJson(url) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${answer.status} from ${url}`);
  return answer.json();
}

// ---------- GeoNames: suggestions while typing ----------

const GEONAMES = "https://secure.geonames.org/searchJSON";
const GEONAMES_USERNAME = "wlf22";

async function suggestVillages(text) {
  const params = new URLSearchParams({
    name_startsWith: text, country: "PS", featureClass: "P", maxRows: 8,
    lang: "ar", style: "FULL", orderby: "relevance", username: GEONAMES_USERNAME,
  });
  const data = await getJson(`${GEONAMES}?${params}`);
  // on errors GeoNames sends "status" instead
  return (data.geonames || []).map((place) => ({
    name: place.name,
    area: place.adminName2 || place.adminName1 || "",
    lat: Number(place.lat),
    lon: Number(place.lng),
  }));
}

// The web service that convert village names to coordinates
const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const foundPlaces = new Map();

async function findPlaces(name) {
  if (!foundPlaces.has(name)) {
    const params = new URLSearchParams({
      q: name, format: "jsonv2", limit: 5, countrycodes: "ps", "accept-language": "ar",
    });
    foundPlaces.set(name, await getJson(`${NOMINATIM}?${params}`));
  }
  return foundPlaces.get(name);
}

// The web service that return us the forecast
const OPEN_METEO = "https://api.open-meteo.com/v1/forecast";
// The weather fields we ask Open-Meteo for
const DAILY = "temperature_2m_max,temperature_2m_min,precipitation_sum,"
            + "precipitation_probability_max,wind_speed_10m_max";
 // working hours temperature, wind and rain
const HOURLY = "temperature_2m,precipitation,precipitation_probability,wind_speed_10m";

// format: json, csv or xlsx
function forecastUrl(lat, lon, format = "json") {
  const params = new URLSearchParams({
    latitude: lat, longitude: lon, daily: DAILY, timezone: "auto", forecast_days: 7, format,
  });
  if (format === "json") params.set("hourly", HOURLY); // downloads stay daily only
  return `${OPEN_METEO}?${params}`;
}

async function forecast(lat, lon) {
  return (await getJson(forecastUrl(lat, lon)));
}
// ---------- QuickChart: the harvest-score chart ----------

const QUICKCHART = "https://quickchart.io/chart";
const COLORS = { good: "#2f7d3a", ok: "#e0a21b", avoid: "#b3261e" };
const RAIN_SCALE_MM = 10;
const RAIN_BAR_DEPTH = 30;// The wettest day reaches

// Skip dry days don't sabotaging the chart
function rainLabel(rainMm) {
  return rainMm >= 1 ? `${Math.round(rainMm * 10) / 10} مم` : "";
}

//Return JS text so QuickChart keeps the formatter and tick callbacks
function chartSettings(days, labels) {
  const mostRain = Math.max(RAIN_SCALE_MM, ...days.map((day) => day.rain_mm)); // Use one scale for the week to make the rainy days easily comparable
  const list = (values) => JSON.stringify(values);// JSON encoding keeps data safe in the chart
  return `{
  type: 'bar',
  data: {
    labels: ${list(labels)},
    datasets: [
      { data: ${list(days.map((day) => day.score))}, backgroundColor: ${list(days.map((day) => COLORS[day.label]))} },
      { data: ${list(days.map((day) => -Math.round(day.rain_mm / mostRain * RAIN_BAR_DEPTH * 10) / 10))}, backgroundColor: '#8aa0b4' }
    ]
  },
  options: {
    legend: { display: false },
    title: { display: true, text: 'درجة قطف الزيتون (من 100)، والمطر تحت الخط', fontFamily: 'Noto Sans Arabic', fontSize: 16 },
    plugins: {
      datalabels: { display: (ctx) => ctx.datasetIndex === 1, anchor: 'start', align: 'bottom',
                    color: '#737373', font: { family: 'Noto Sans Arabic', size: 12 },
                    formatter: (value, ctx) => ${list(days.map((day) => rainLabel(day.rain_mm)))}[ctx.dataIndex] }
    },
    scales: {
      xAxes: [{ stacked: true, ticks: { reverse: true, fontFamily: 'Noto Sans Arabic', fontSize: 13 } }],
      yAxes: [{ stacked: true, position: 'right',
                ticks: { min: ${-(RAIN_BAR_DEPTH + 10)}, max: 100, stepSize: 10, callback: (value) => value < 0 ? '' : value } }]
    }
  }
}`;
}

// format: png, pdf or svg
function chartUrl(days, labels, format = "png") {
  const params = new URLSearchParams({
    c: chartSettings(days, labels), format, width: 700, height: 400, backgroundColor: "white",
  });
  return `${QUICKCHART}?${params}`;
}
