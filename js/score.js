// Harvest score for each day of the week.
// The score start at 100, and with each bad attribute it decreases
const TEMP = {from: 20, to: 25, fullAt: 10, max: 20};
const WIND = {from: 0, to: 15, fullAt: 25, max: 40};
const RAIN = {fullAt: 5, max: 40};
const WORK_HOURS = {from: 7, to: 17};
const GOOD_FROM = 80;
const OK_FROM = 60;

// Open-Meteo's hourly lists working hours per day
function workHours(hourly) {
    const days = new Map();
    hourly.time.forEach((time, i) => {
        const [date, clock] = time.split("T");
        const hour = Number(clock.slice(0, 2));

        if (!days.has(date))
            days.set(date, []);

        if (hour < WORK_HOURS.from || hour > WORK_HOURS.to)
            return;

        // Open-Meteo sometimes sends null
        days.get(date).push({
            temp: hourly.temperature_2m[i],
            chance: hourly.precipitation_probability[i] || 0,
            mm: hourly.precipitation[i] || 0,
            wind: hourly.wind_speed_10m[i] || 0,
        });
    });
    return days;
}

function sum(list) {
    let total = 0;
    for (const x of list) {
        total += x;
    }
    return total;
}

// Return object of one day data for working hours
function readDay(date, hours) {
    const temps = [];
    for (const h of hours) {
        if (h.temp !== null)
            temps.push(h.temp);
    }

    return {
        date,
        rain_chance: Math.max(0, ...hours.map((h) => h.chance)),
        rain_mm: sum(hours.map((h) => h.mm)),
        rain_expected: sum(hours.map((h) => (h.chance / 100) * h.mm)),
        wind: hours.length ? sum(hours.map((h) => h.wind)) / hours.length : 0,
        work_temp: sum(temps) / temps.length,
        tmin: Math.min(...temps),
        tmax: Math.max(...temps),
    };
}

function rangePenalty(value, range) {
    const distance = Math.max(range.from - value, value - range.to, 0);
    return Math.min(range.max, range.max * (distance / range.fullAt) ** 2);
}

function rainPenalty(day) {
    return Math.min(RAIN.max, RAIN.max * (day.rain_expected / RAIN.fullAt));
}

function dayScore(day) {
    let score = 100 - rainPenalty(day) - rangePenalty(day.wind, WIND) - rangePenalty(day.work_temp, TEMP);
    return Math.max(0, Math.round(score));
}

function labelFor(score) {
    if (score >= GOOD_FROM)
        return "good";
    if (score >= OK_FROM)
        return "ok";
    return "avoid";
}

function scoreDays(answer) {
    const days = [];

    for (const [date, hours] of workHours(answer.hourly)) {
        const day = readDay(date, hours);
        const score = dayScore(day);
        days.push({...day, score, label: labelFor(score)});
    }
    return days;
}

function bestDay(days) {
    let best = days[0];

    for (const day of days) {
        if (day.score > best.score)
            best = day;
    }
    return best;
}
