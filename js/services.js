// The method used to call web services
async function getJson(url) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${answer.status} from ${url}`);
  return answer.json();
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

function forecastUrl(lat, lon, format = "json") {
  const params = new URLSearchParams({
    latitude: lat, longitude: lon, daily: DAILY, timezone: "auto", forecast_days: 7, format,
  });
  return `${OPEN_METEO}?${params}`;
}

async function forecast(lat, lon) {
  return (await getJson(forecastUrl(lat, lon))).daily;
}