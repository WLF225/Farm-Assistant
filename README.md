# Farm Assistant (مساعد المزارع)

COM4381 Web Services Technologies, Project 1: Consuming RESTful Web Service APIs.

## Group members

| Name | Student ID |
|------|------------|
| Ibrahim | 1230432|
| Zaid | 1230206 |
| Zaki | 1230149 |

## What it does

An Arabic web page that tells an olive farmer in the West Bank which day this week is best for picking olives.
Type a village name, and the page shows the best day, a map, a chart of each day's harvest score, the week's
weather table, and downloads of the chart and the forecast.

The page is plain HTML, CSS and JavaScript. It calls four public REST APIs directly from the browser with `fetch`:

| API | What we use it for |
|-----|--------------------|
| [GeoNames](https://www.geonames.org/) | Village suggestions after typing 2 letters |
| [Nominatim](https://nominatim.org/) (OpenStreetMap) | Village name to coordinates |
| [Open-Meteo](https://open-meteo.com/) | The 7-day forecast (JSON), and the CSV / Excel downloads |
| [QuickChart](https://quickchart.io/) | The harvest-score chart (PNG, PDF, SVG) |

The code is in this repository. The Postman collection for the demo is in `postman/`.

## How to run it (Windows)

You need an internet connection and a web browser. Nothing has to be installed.

1. Download the code: `git clone https://github.com/WLF225/Farm-Assistant.git`, or on GitHub click **Code → Download ZIP** and unzip it.
2. Double-click `index.html`.
