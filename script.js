// ===== Settings =====
const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";
const AIR_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";
const DEFAULT_CITY = "Jeddah";

// ===== Page elements =====
const searchForm = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const locationBtn = document.getElementById("location-btn");
const celsiusBtn = document.getElementById("celsius-btn");
const fahrenheitBtn = document.getElementById("fahrenheit-btn");
const langBtn = document.getElementById("lang-btn");

const scene = document.getElementById("scene");
const cityNameEl = document.getElementById("city-name");
const tempEl = document.getElementById("temp");
const conditionEl = document.getElementById("condition");
const highEl = document.getElementById("temp-high");
const lowEl = document.getElementById("temp-low");
const updatedEl = document.getElementById("updated-time");
const statusEl = document.getElementById("status");

const hourlyList = document.getElementById("hourly-list");
const dailyList = document.getElementById("daily-list");

const alertsEl = document.getElementById("alerts");
const alertsList = document.getElementById("alerts-list");
const alertsSource = document.getElementById("alerts-source");

// ===== Saved choices =====
let unit = localStorage.getItem("unit");
let lang = localStorage.getItem("lang");

if (unit !== "celsius" && unit !== "fahrenheit") {
  unit = "celsius";
}

if (lang !== "en" && lang !== "ar") {
  lang = "en";
}

let currentPlace = null;

// ===== Find a city =====
async function searchCities(name, count, signal) {
  const params = new URLSearchParams({
    name: name,
    count: count,
    language: lang,
    format: "json"
  });

  const response = await fetch(`${GEO_URL}?${params}`, { signal });

  if (!response.ok) {
    throw new Error("network");
  }

  const data = await response.json();

  return (data.results || []).map((place) => ({
    name: place.name,
    region: place.admin1 || "",
    country: place.country || "",
    countryCode: place.country_code || "",
    latitude: place.latitude,
    longitude: place.longitude,
    timezone: place.timezone
  }));
}

async function findCity(name) {
  const results = await searchCities(name, 1);

  if (results.length === 0) {
    throw new Error("not-found");
  }

  return results[0];
}

// ===== Get the weather =====
async function getWeather(latitude, longitude) {
  const params = new URLSearchParams({
    latitude: latitude,
    longitude: longitude,
    current: [
      "temperature_2m",
      "apparent_temperature",
      "relative_humidity_2m",
      "weather_code",
      "wind_speed_10m",
      "wind_direction_10m",
      "is_day",
      "dew_point_2m",
      "pressure_msl",
      "uv_index",
      "visibility"
    ].join(","),
    hourly: [
      "temperature_2m",
      "weather_code",
      "is_day",
      "precipitation",
      "wind_gusts_10m",
      "pressure_msl"
    ].join(","),
    daily: [
      "weather_code",
      "temperature_2m_max",
      "temperature_2m_min",
      "sunrise",
      "sunset",
      "uv_index_max"
    ].join(","),
    temperature_unit: unit,
    wind_speed_unit: unit === "fahrenheit" ? "mph" : "kmh",
    timezone: "auto",
    forecast_days: 7
  });

  const response = await fetch(`${WEATHER_URL}?${params}`);

  if (!response.ok) {
    throw new Error("network");
  }

  return response.json();
}

// ===== Weather codes =====
const WEATHER_CODES = {
  0:  { type: "clear",  en: "Clear",                  ar: "صافٍ" },
  1:  { type: "partly", en: "Mostly clear",           ar: "صافٍ غالبًا" },
  2:  { type: "partly", en: "Partly cloudy",          ar: "غائم جزئيًا" },
  3:  { type: "cloudy", en: "Cloudy",                 ar: "غائم" },
  45: { type: "cloudy", en: "Fog",                    ar: "ضباب" },
  48: { type: "cloudy", en: "Freezing fog",           ar: "ضباب متجمد" },
  51: { type: "rain",   en: "Light drizzle",          ar: "رذاذ خفيف" },
  53: { type: "rain",   en: "Drizzle",                ar: "رذاذ" },
  55: { type: "rain",   en: "Heavy drizzle",          ar: "رذاذ كثيف" },
  56: { type: "rain",   en: "Freezing drizzle",       ar: "رذاذ متجمد" },
  57: { type: "rain",   en: "Freezing drizzle",       ar: "رذاذ متجمد" },
  61: { type: "rain",   en: "Light rain",             ar: "مطر خفيف" },
  63: { type: "rain",   en: "Rain",                   ar: "مطر" },
  65: { type: "rain",   en: "Heavy rain",             ar: "مطر غزير" },
  66: { type: "rain",   en: "Freezing rain",          ar: "مطر متجمد" },
  67: { type: "rain",   en: "Freezing rain",          ar: "مطر متجمد" },
  71: { type: "snow",   en: "Light snow",             ar: "ثلج خفيف" },
  73: { type: "snow",   en: "Snow",                   ar: "ثلج" },
  75: { type: "snow",   en: "Heavy snow",             ar: "ثلج كثيف" },
  77: { type: "snow",   en: "Snow grains",            ar: "حبيبات ثلجية" },
  80: { type: "rain",   en: "Rain showers",           ar: "زخات مطر" },
  81: { type: "rain",   en: "Rain showers",           ar: "زخات مطر" },
  82: { type: "rain",   en: "Heavy showers",          ar: "زخات غزيرة" },
  85: { type: "snow",   en: "Snow showers",           ar: "زخات ثلجية" },
  86: { type: "snow",   en: "Snow showers",           ar: "زخات ثلجية" },
  95: { type: "storm",  en: "Thunderstorm",           ar: "عاصفة رعدية" },
  96: { type: "storm",  en: "Thunderstorm with hail", ar: "عاصفة رعدية مع برد" },
  99: { type: "storm",  en: "Thunderstorm with hail", ar: "عاصفة رعدية مع برد" }
};

function getWeatherInfo(code, isDay) {
  const info = WEATHER_CODES[code] || WEATHER_CODES[3];
  const isClearSky = info.type === "clear" || info.type === "partly";

  let label = info[lang];

  if (code === 0 && isDay) {
    label = lang === "ar" ? "مشمس" : "Sunny";
  }

  let theme = "";

  if (!isDay && (isClearSky || info.type === "cloudy")) {
    theme = "night";
  } else if (!isClearSky) {
    theme = info.type;
  }

  return { type: info.type, label: label, theme: theme };
}

// ===== Scene =====
function addToScene(tag, className, count = 1) {
  for (let i = 0; i < count; i++) {
    const el = document.createElement(tag);
    el.className = className;
    scene.appendChild(el);
  }
}

function drawScene(type, isDay) {
  scene.replaceChildren();

  if (type === "clear") {
    if (isDay) {
      addToScene("div", "sun");
    } else {
      addToScene("div", "moon");
      addToScene("span", "star", 4);
    }
  } else if (type === "partly") {
    addToScene("div", isDay ? "sun" : "moon");
    addToScene("div", "cloud");
  } else if (type === "cloudy") {
    addToScene("div", "cloud cloud--back");
    addToScene("div", "cloud");
  } else if (type === "rain") {
    addToScene("div", "cloud cloud--rain");
    addToScene("span", "drop", 5);
  } else if (type === "snow") {
    addToScene("div", "cloud");
    addToScene("span", "flake", 5);
  } else if (type === "storm") {
    addToScene("div", "cloud cloud--storm");
    addToScene("span", "drop", 5);
  }
}

function setTheme(theme) {
  document.body.className = theme;
}

// ===== Formatting =====
function getLocale() {
  return lang === "ar" ? "ar-SA" : "en-US";
}

function formatNumber(value) {
  const rounded = Math.round(value) || 0;
  return rounded.toLocaleString(getLocale());
}

function formatTemp(value) {
  return `${formatNumber(value)}°`;
}

function formatTime(isoString) {
  return new Date(isoString).toLocaleTimeString(getLocale(), {
    hour: "numeric",
    minute: "2-digit"
  });
}

function formatWind(speed, degrees) {
  const directions = {
    en: ["N", "NE", "E", "SE", "S", "SW", "W", "NW"],
    ar: ["ش", "ش ق", "ق", "ج ق", "ج", "ج غ", "غ", "ش غ"]
  };
  const units = {
    en: { kmh: "km/h", mph: "mph" },
    ar: { kmh: "كم/س", mph: "ميل/س" }
  };

  const index = Math.round(degrees / 45) % 8;
  const speedUnit = unit === "fahrenheit" ? "mph" : "kmh";

  return `${formatNumber(speed)} ${units[lang][speedUnit]} ${directions[lang][index]}`;
}

// ===== Show current weather =====
function renderCurrent(place, data) {
  const current = data.current;
  const daily = data.daily;
  const info = getWeatherInfo(current.weather_code, current.is_day);

  const displayName = place.isMyLocation ? (lang === "ar" ? "موقعي" : "My location") : place.name;
  cityNameEl.textContent = displayName;
  tempEl.textContent = formatTemp(current.temperature_2m);
  conditionEl.textContent = info.label;
  highEl.textContent = formatNumber(daily.temperature_2m_max[0]);
  lowEl.textContent = formatNumber(daily.temperature_2m_min[0]);

  updatedEl.textContent = formatTime(current.time);
  updatedEl.dateTime = current.time;

  drawScene(info.type, current.is_day);
  setTheme(info.theme);

  document.title = `${displayName} ${formatTemp(current.temperature_2m)} | ${TEXT[lang].appName}`;
}

// ===== Icons =====
const SVG_NS = "http://www.w3.org/2000/svg";

function makeIcon(type, isDay) {
  let name = type;

  if (type === "clear") {
    name = isDay ? "sun" : "moon";
  } else if (type === "partly") {
    name = isDay ? "partly-day" : "partly-night";
  } else if (type === "cloudy") {
    name = "cloud";
  }

  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");

  const use = document.createElementNS(SVG_NS, "use");
  use.setAttribute("href", `#icon-${name}`);

  svg.appendChild(use);
  return svg;
}

// ===== Hourly forecast =====
function formatHour(isoString) {
  return new Date(isoString).toLocaleTimeString(getLocale(), { hour: "numeric" });
}

function renderHourly(data) {
  const hourly = data.hourly;
  const thisHour = data.current.time.slice(0, 13) + ":00";
  const start = Math.max(hourly.time.indexOf(thisHour), 0);

  hourlyList.replaceChildren();

  for (let i = start; i < start + 24; i++) {
    const isDay = hourly.is_day[i];
    const info = getWeatherInfo(hourly.weather_code[i], isDay);

    const item = document.createElement("li");
    item.className = "hour";

    const time = document.createElement("span");
    time.textContent = i === start ? (lang === "ar" ? "الآن" : "Now") : formatHour(hourly.time[i]);

    const label = document.createElement("span");
    label.className = "visually-hidden";
    label.textContent = info.label;

    const temp = document.createElement("span");
    temp.className = "hour-temp";
    temp.textContent = formatTemp(hourly.temperature_2m[i]);

    item.append(time, makeIcon(info.type, isDay), label, temp);
    hourlyList.appendChild(item);
  }
}

// ===== 7-day forecast =====
function formatDay(dateString, index) {
  if (index === 0) {
    return lang === "ar" ? "اليوم" : "Today";
  }

  return new Date(`${dateString}T12:00`).toLocaleDateString(getLocale(), { weekday: "short" });
}

function renderDaily(data) {
  const daily = data.daily;
  const weekLow = Math.min(...daily.temperature_2m_min);
  const weekHigh = Math.max(...daily.temperature_2m_max);
  const weekRange = weekHigh - weekLow || 1;

  dailyList.replaceChildren();

  daily.time.forEach((date, i) => {
    const low = daily.temperature_2m_min[i];
    const high = daily.temperature_2m_max[i];
    const info = getWeatherInfo(daily.weather_code[i], 1);

    const row = document.createElement("li");
    row.className = "day";

    const dayName = document.createElement("span");
    dayName.className = "day-name";
    dayName.textContent = formatDay(date, i);

    const label = document.createElement("span");
    label.className = "visually-hidden";
    label.textContent = info.label;

    const lowText = document.createElement("span");
    lowText.className = "day-low";
    lowText.textContent = formatTemp(low);

    const range = document.createElement("span");
    range.className = "range";

    const fill = document.createElement("span");
    fill.className = "range-fill";
    fill.style.insetInlineStart = `${((low - weekLow) / weekRange) * 100}%`;
    fill.style.width = `${((high - low) / weekRange) * 100}%`;
    range.appendChild(fill);

    const highText = document.createElement("span");
    highText.className = "day-high";
    highText.textContent = formatTemp(high);

    row.append(dayName, makeIcon(info.type, 1), label, lowText, range, highText);
    dailyList.appendChild(row);
  });
}

// ===== Weather alerts =====
const ALERT_TEXT = {
  en: {
    sandstorm: "Sandstorm, very low visibility",
    dust: "Blowing dust, reduced visibility",
    storm: "Thunderstorms",
    heavyRain: "Heavy rain, flooding possible",
    heavySnow: "Heavy snow",
    wind: "Strong wind gusts up to {value}",
    heat: "Extreme heat up to {value}"
  },
  ar: {
    sandstorm: "عاصفة رملية وتدنٍّ شديد في الرؤية",
    dust: "غبار مثار يحد من الرؤية",
    storm: "عواصف رعدية",
    heavyRain: "أمطار غزيرة واحتمال سيول",
    heavySnow: "ثلوج كثيفة",
    wind: "هبات رياح شديدة تصل إلى {value}",
    heat: "حرارة شديدة تصل إلى {value}"
  }
};

const OFFICIAL_SOURCES = {
  SA: { en: "National Center for Meteorology", ar: "المركز الوطني للأرصاد", url: "https://ncm.gov.sa" },
  AE: { en: "UAE National Center of Meteorology", ar: "المركز الوطني للأرصاد في الإمارات", url: "https://www.ncm.gov.ae" },
  US: { en: "National Weather Service", ar: "هيئة الأرصاد الوطنية الأمريكية", url: "https://www.weather.gov" },
  GB: { en: "Met Office", ar: "مكتب الأرصاد البريطاني", url: "https://www.metoffice.gov.uk" }
};

const DEFAULT_SOURCE = {
  en: "WMO Severe Weather Information Centre",
  ar: "مركز معلومات الطقس القاسي التابع للمنظمة العالمية للأرصاد",
  url: "https://severeweather.wmo.int"
};

async function getAirQuality(latitude, longitude) {
  try {
    const params = new URLSearchParams({
      latitude: latitude,
      longitude: longitude,
      current: "us_aqi",
      hourly: "dust",
      timezone: "auto",
      forecast_days: 2
    });

    const response = await fetch(`${AIR_URL}?${params}`);

    if (!response.ok) {
      return null;
    }

    return response.json();
  } catch {
    return null;
  }
}

function findAlerts(data, dust) {
  const hourly = data.hourly;
  const thisHour = data.current.time.slice(0, 13) + ":00";
  const start = Math.max(hourly.time.indexOf(thisHour), 0);
  const isFahrenheit = unit === "fahrenheit";
  const gustLimit = isFahrenheit ? 43 : 70;
  const heatLimit = isFahrenheit ? 113 : 45;
  const found = {};

  function add(type, time, value) {
    if (!found[type]) {
      found[type] = { type: type, time: time, value: value };
    } else if (value > found[type].value) {
      found[type].value = value;
    }
  }

  for (let i = start; i < start + 24 && i < hourly.time.length; i++) {
    const code = hourly.weather_code[i];
    const time = hourly.time[i];

    if (code >= 95) {
      add("storm", time);
    }
    if ([65, 67, 82].includes(code) || hourly.precipitation[i] >= 10) {
      add("heavyRain", time);
    }
    if ([75, 86].includes(code)) {
      add("heavySnow", time);
    }
    if (hourly.wind_gusts_10m[i] >= gustLimit) {
      add("wind", time, hourly.wind_gusts_10m[i]);
    }
    if (hourly.temperature_2m[i] >= heatLimit) {
      add("heat", time, hourly.temperature_2m[i]);
    }
  }

  if (dust && dust.hourly) {
    const dustStart = Math.max(dust.hourly.time.indexOf(thisHour), 0);

    for (let i = dustStart; i < dustStart + 24 && i < dust.hourly.time.length; i++) {
      const level = dust.hourly.dust[i];

      if (level >= 1000) {
        add("sandstorm", dust.hourly.time[i], level);
      } else if (level >= 400) {
        add("dust", dust.hourly.time[i], level);
      }
    }
  }

  if (found.sandstorm) {
    delete found.dust;
  }

  return Object.values(found);
}

function speedUnitLabel() {
  const labels = {
    en: { kmh: "km/h", mph: "mph" },
    ar: { kmh: "كم/س", mph: "ميل/س" }
  };

  return labels[lang][unit === "fahrenheit" ? "mph" : "kmh"];
}

function alertTitle(alert) {
  let text = ALERT_TEXT[lang][alert.type];

  if (alert.type === "wind") {
    text = text.replace("{value}", `${formatNumber(alert.value)} ${speedUnitLabel()}`);
  } else if (alert.type === "heat") {
    text = text.replace("{value}", formatTemp(alert.value));
  }

  return text;
}

function alertTime(time, thisHour) {
  if (time === thisHour) {
    return TEXT[lang].alertNow;
  }

  const hour = formatHour(time);
  const isToday = time.slice(0, 10) === thisHour.slice(0, 10);
  const template = isToday ? TEXT[lang].alertFrom : TEXT[lang].alertTomorrow;

  return template.replace("{time}", hour);
}

function renderAlerts(place, data, dust) {
  const alerts = findAlerts(data, dust);
  const thisHour = data.current.time.slice(0, 13) + ":00";

  alertsList.replaceChildren();

  if (alerts.length === 0) {
    alertsEl.hidden = true;
    return;
  }

  alerts.forEach((alert) => {
    const item = document.createElement("li");
    item.className = "alert";

    const title = document.createElement("p");
    title.className = "alert-title";
    title.textContent = alertTitle(alert);

    const time = document.createElement("p");
    time.className = "alert-time";
    time.textContent = alertTime(alert.time, thisHour);

    item.append(title, time);
    alertsList.appendChild(item);
  });

  const source = OFFICIAL_SOURCES[place.countryCode] || DEFAULT_SOURCE;
  alertsSource.textContent = source[lang];
  alertsSource.href = source.url;

  alertsEl.hidden = false;
}

// ===== Detail tiles =====
const UV_LEVELS = [
  { max: 2,        color: "#3B8E3B", en: "Low",       ar: "منخفض" },
  { max: 5,        color: "#C99A06", en: "Moderate",  ar: "معتدل" },
  { max: 7,        color: "#E07B00", en: "High",      ar: "مرتفع" },
  { max: 10,       color: "#C62828", en: "Very high", ar: "مرتفع جدًا" },
  { max: Infinity, color: "#7B3F8C", en: "Extreme",   ar: "شديد" }
];

const AQI_LEVELS = [
  { max: 50,       color: "#3B8E3B", en: "Good",                           ar: "جيدة" },
  { max: 100,      color: "#C99A06", en: "Moderate",                       ar: "معتدلة" },
  { max: 150,      color: "#E07B00", en: "Unhealthy for sensitive groups", ar: "غير صحية للفئات الحساسة" },
  { max: 200,      color: "#C62828", en: "Unhealthy",                      ar: "غير صحية" },
  { max: 300,      color: "#7B3F8C", en: "Very unhealthy",                 ar: "غير صحية جدًا" },
  { max: Infinity, color: "#7E1F23", en: "Hazardous",                      ar: "خطرة" }
];

const MOON_PHASES = [
  { en: "New moon",        ar: "محاق" },
  { en: "Waxing crescent", ar: "هلال متزايد" },
  { en: "First quarter",   ar: "تربيع أول" },
  { en: "Waxing gibbous",  ar: "أحدب متزايد" },
  { en: "Full moon",       ar: "بدر" },
  { en: "Waning gibbous",  ar: "أحدب متناقص" },
  { en: "Last quarter",    ar: "تربيع أخير" },
  { en: "Waning crescent", ar: "هلال متناقص" }
];

const tileEls = {
  temp: document.getElementById("temp-tile"),
  feels: document.getElementById("feels-tile"),
  wind: document.getElementById("wind-tile"),
  humidity: document.getElementById("humidity-tile"),
  uv: document.getElementById("uv-tile"),
  air: document.getElementById("air-tile"),
  dew: document.getElementById("dew-tile"),
  pressure: document.getElementById("pressure-tile"),
  visibility: document.getElementById("visibility-tile"),
  phase: document.getElementById("phase-tile"),
  sun: document.getElementById("sun-tile"),
  moon: document.getElementById("moon-tile")
};

// --- Small helpers ---
function makeText(tag, className, text) {
  const el = document.createElement(tag);

  if (className) {
    el.className = className;
  }

  el.textContent = text;
  return el;
}

function svgEl(tag, attributes = {}) {
  const el = document.createElementNS(SVG_NS, tag);

  Object.entries(attributes).forEach(([name, value]) => {
    el.setAttribute(name, value);
  });

  return el;
}

function findLevel(levels, value) {
  return levels.find((level) => value <= level.max);
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function toCelsius(value) {
  return unit === "fahrenheit" ? ((value - 32) * 5) / 9 : value;
}

function hourIndex(data) {
  const thisHour = data.current.time.slice(0, 13) + ":00";
  return Math.max(data.hourly.time.indexOf(thisHour), 0);
}

function minutesOfDay(isoString) {
  return Number(isoString.slice(11, 13)) * 60 + Number(isoString.slice(14, 16));
}

// Angles are in degrees, measured clockwise from 12 o'clock.
function pointOnCircle(cx, cy, r, degrees) {
  const angle = (degrees * Math.PI) / 180;
  return { x: cx + r * Math.sin(angle), y: cy - r * Math.cos(angle) };
}

function arcPath(cx, cy, r, startDeg, endDeg) {
  const start = pointOnCircle(cx, cy, r, startDeg);
  const end = pointOnCircle(cx, cy, r, endDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;

  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

// A 220° gauge with text in the middle.
function makeGauge(fraction, color, mainText, subText) {
  const wrap = document.createElement("div");
  wrap.className = "gauge";

  const svg = svgEl("svg", { viewBox: "0 0 100 80", class: "gauge-svg", "aria-hidden": "true" });
  svg.appendChild(svgEl("path", { d: arcPath(50, 50, 38, -110, 110), class: "gauge-track" }));

  const amount = clamp(fraction, 0, 1);

  if (amount > 0) {
    const value = svgEl("path", { d: arcPath(50, 50, 38, -110, -110 + 220 * amount), class: "gauge-value" });
    value.style.stroke = color;
    svg.appendChild(value);
  }

  const text = document.createElement("div");
  text.className = "gauge-text";
  text.append(makeText("p", "gauge-main", mainText), makeText("p", "gauge-sub", subText));

  wrap.append(svg, text);
  return wrap;
}

// The sun or moon path across the sky, with a marker for "now".
function makeArc(fraction, markerClass, dashed) {
  const svg = svgEl("svg", { viewBox: "0 0 300 80", class: "arc-svg", "aria-hidden": "true" });

  svg.append(
    svgEl("line", { x1: 0, y1: 66, x2: 300, y2: 66, class: "arc-horizon" }),
    svgEl("path", { d: "M 30 66 Q 150 -14 270 66", class: dashed ? "arc-path arc-path--dashed" : "arc-path" }),
    svgEl("circle", { cx: 30, cy: 66, r: 3.5, class: "arc-end" }),
    svgEl("circle", { cx: 270, cy: 66, r: 3.5, class: "arc-end" })
  );

  if (fraction !== null && fraction >= 0 && fraction <= 1) {
    const t = fraction;
    const x = (1 - t) ** 2 * 30 + 2 * (1 - t) * t * 150 + t ** 2 * 270;
    const y = (1 - t) ** 2 * 66 + 2 * (1 - t) * t * -14 + t ** 2 * 66;
    svg.appendChild(svgEl("circle", { cx: x, cy: y, r: 7, class: markerClass }));
  }

  return svg;
}

function makeArcLabels(startLabel, startTime, endLabel, endTime) {
  const row = document.createElement("div");
  row.className = "arc-labels";

  const start = document.createElement("div");
  start.append(makeText("p", "arc-label", startLabel), makeText("p", "arc-time", startTime));

  const end = document.createElement("div");
  end.append(makeText("p", "arc-label", endLabel), makeText("p", "arc-time", endTime));

  row.append(start, end);
  return row;
}

// --- Tiles ---
function renderTempTile(data) {
  const hourly = data.hourly;
  const today = data.daily.time[0];
  const low = data.daily.temperature_2m_min[0];
  const high = data.daily.temperature_2m_max[0];
  const range = high - low || 1;

  const row = document.createElement("div");
  row.className = "tile-row";
  row.append(
    makeText("span", "tile-low", `${TEXT[lang].low} ${formatTemp(low)}`),
    makeText("span", "", `${TEXT[lang].high} ${formatTemp(high)}`)
  );

  const bars = document.createElement("div");
  bars.className = "temp-bars";
  bars.setAttribute("aria-hidden", "true");

  for (let hour = 0; hour < 24; hour += 2) {
    const i = hourly.time.indexOf(`${today}T${String(hour).padStart(2, "0")}:00`);

    if (i >= 0) {
      const bar = document.createElement("span");
      bar.className = "temp-bar";
      bar.style.height = `${20 + 80 * clamp((hourly.temperature_2m[i] - low) / range, 0, 1)}%`;
      bars.appendChild(bar);
    }
  }

  tileEls.temp.replaceChildren(row, bars);
}

function renderFeelsTile(data) {
  const actual = data.current.temperature_2m;
  const feels = data.current.apparent_temperature;
  const difference = toCelsius(feels) - toCelsius(actual);

  const circle = makeText("p", "feels-circle", formatTemp(feels));
  let label = TEXT[lang].similar;

  if (difference >= 2) {
    circle.classList.add("feels-circle--warm");
    label = TEXT[lang].warmer;
  } else if (difference <= -2) {
    circle.classList.add("feels-circle--cool");
    label = TEXT[lang].cooler;
  }

  tileEls.feels.replaceChildren(circle, makeText("p", "tile-sub", label));
}

function renderWindTile(data) {
  const speed = data.current.wind_speed_10m;
  const degrees = data.current.wind_direction_10m;

  const svg = svgEl("svg", { viewBox: "0 0 100 100", class: "compass", "aria-hidden": "true" });
  const north = svgEl("text", { x: 50, y: 12, "text-anchor": "middle", class: "compass-n" });
  north.textContent = lang === "ar" ? "ش" : "N";

  const arrow = svgEl("g", { transform: `rotate(${(degrees + 180) % 360} 50 54)` });
  arrow.append(
    svgEl("line", { x1: 50, y1: 78, x2: 50, y2: 36, class: "compass-arrow" }),
    svgEl("path", { d: "M 50 28 L 44.5 39 L 55.5 39 Z", class: "compass-head" }),
    svgEl("circle", { cx: 50, cy: 54, r: 3.5, class: "compass-head" })
  );

  svg.append(svgEl("circle", { cx: 50, cy: 54, r: 34, class: "compass-ring" }), north, arrow);

  tileEls.wind.replaceChildren(svg, makeText("p", "tile-row-center", formatWind(speed, degrees)));
}

function renderHumidityTile(data) {
  const humidity = data.current.relative_humidity_2m;
  let label = TEXT[lang].comfortable;

  if (humidity < 30) {
    label = TEXT[lang].dry;
  } else if (humidity > 60) {
    label = TEXT[lang].humid;
  }

  tileEls.humidity.replaceChildren(
    makeGauge(humidity / 100, "#3F7CAC", `${formatNumber(humidity)}%`, label)
  );
}

function renderUvTile(data) {
  const uv = Math.max(data.current.uv_index || 0, 0);
  const level = findLevel(UV_LEVELS, Math.round(uv));
  const active = Math.min(Math.round(uv), 11);

  const wrap = document.createElement("div");
  wrap.className = "gauge";

  const svg = svgEl("svg", { viewBox: "0 0 100 80", class: "gauge-svg", "aria-hidden": "true" });

  for (let i = 0; i < 11; i++) {
    const angle = -110 + i * 22;
    const inner = pointOnCircle(50, 50, 31, angle);
    const outer = pointOnCircle(50, 50, 41, angle);
    const segment = svgEl("line", { x1: inner.x, y1: inner.y, x2: outer.x, y2: outer.y, class: "uv-seg" });

    if (i < active) {
      segment.style.stroke = level.color;
    }

    svg.appendChild(segment);
  }

  const text = document.createElement("div");
  text.className = "gauge-text";
  text.append(makeText("p", "gauge-main", formatNumber(uv)), makeText("p", "gauge-sub", level[lang]));

  wrap.append(svg, text);
  tileEls.uv.replaceChildren(wrap);
}

function renderAirTile(air) {
  const aqi = air && air.current ? air.current.us_aqi : null;

  if (aqi === null || aqi === undefined) {
    tileEls.air.replaceChildren(
      makeText("p", "tile-value", "--"),
      makeText("p", "tile-sub", TEXT[lang].notAvailable)
    );
    return;
  }

  const level = findLevel(AQI_LEVELS, aqi);
  tileEls.air.replaceChildren(makeGauge(aqi / 300, level.color, formatNumber(aqi), level[lang]));
}

function renderDewTile(data) {
  const dew = data.current.dew_point_2m;
  const dewC = toCelsius(dew);
  const scaleMin = unit === "fahrenheit" ? 14 : -10;
  const scaleMax = unit === "fahrenheit" ? 86 : 30;

  let label = TEXT[lang].oppressive;

  if (dewC <= 10) {
    label = TEXT[lang].dry;
  } else if (dewC <= 16) {
    label = TEXT[lang].comfortable;
  } else if (dewC <= 21) {
    label = TEXT[lang].humid;
  }

  const meter = document.createElement("div");
  meter.className = "meter";
  meter.setAttribute("aria-hidden", "true");

  const fill = document.createElement("div");
  fill.className = "meter-fill";
  fill.style.width = `${clamp((dew - scaleMin) / (scaleMax - scaleMin), 0.04, 1) * 100}%`;
  meter.appendChild(fill);

  const scale = document.createElement("div");
  scale.className = "meter-scale";
  scale.setAttribute("aria-hidden", "true");
  scale.append(makeText("span", "", formatTemp(scaleMin)), makeText("span", "", formatTemp(scaleMax)));

  tileEls.dew.replaceChildren(
    makeText("p", "tile-value", formatTemp(dew)),
    meter,
    scale,
    makeText("p", "tile-sub", label)
  );
}

function renderPressureTile(data) {
  const pressure = data.current.pressure_msl;
  const i = hourIndex(data);
  const earlier = i >= 3 ? data.hourly.pressure_msl[i - 3] : pressure;
  const change = pressure - earlier;

  let trend = TEXT[lang].steady;

  if (change > 1) {
    trend = TEXT[lang].rising;
  } else if (change < -1) {
    trend = TEXT[lang].falling;
  }

  tileEls.pressure.replaceChildren(
    makeGauge((pressure - 960) / 100, "#5B7C99", `${formatNumber(pressure)} ${TEXT[lang].hpa}`, trend)
  );
}

function renderVisibilityTile(data) {
  const meters = data.current.visibility;
  const useMiles = unit === "fahrenheit";
  const distance = useMiles ? meters / 1609.34 : meters / 1000;
  const digits = distance < 10 ? 1 : 0;

  const value = distance.toLocaleString(getLocale(), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  });

  let label = TEXT[lang].visGood;

  if (meters < 1000) {
    label = TEXT[lang].visVeryPoor;
  } else if (meters < 4000) {
    label = TEXT[lang].visPoor;
  } else if (meters < 10000) {
    label = TEXT[lang].visModerate;
  }

  const bars = document.createElement("div");
  bars.className = "vis-bars";
  bars.setAttribute("aria-hidden", "true");

  const filled = Math.round(clamp(meters / 20000, 0, 1) * 10);

  for (let i = 0; i < 10; i++) {
    const bar = document.createElement("span");
    bar.className = i < filled ? "vis-bar vis-bar--on" : "vis-bar";
    bar.style.height = `${40 + i * 6.5}%`;
    bars.appendChild(bar);
  }

  tileEls.visibility.replaceChildren(
    makeText("p", "tile-value", `${value} ${useMiles ? TEXT[lang].mi : TEXT[lang].km}`),
    bars,
    makeText("p", "tile-sub", label)
  );
}

function renderPhaseTile() {
  const { phase, fraction } = Moon.getIllumination(new Date());
  const name = MOON_PHASES[Math.round(phase * 8) % 8][lang];

  const svg = svgEl("svg", { viewBox: "0 0 64 64", class: "phase-svg", "aria-hidden": "true" });
  svg.appendChild(svgEl("circle", { cx: 32, cy: 32, r: 28, class: "phase-dark" }));

  if (fraction > 0.01) {
    const r = 28;
    const waxing = phase < 0.5;
    const terminator = r * Math.abs(Math.cos(2 * Math.PI * phase));
    const outerSweep = waxing ? 1 : 0;
    const innerSweep = waxing === fraction > 0.5 ? 1 : 0;

    svg.appendChild(svgEl("path", {
      d: `M 32 4 A ${r} ${r} 0 0 ${outerSweep} 32 60 A ${terminator} ${r} 0 0 ${innerSweep} 32 4 Z`,
      class: "phase-lit"
    }));
  }

  tileEls.phase.replaceChildren(
    svg,
    makeText("p", "tile-row-center", name),
    makeText("p", "tile-sub", TEXT[lang].lit.replace("{value}", `${formatNumber(fraction * 100)}%`))
  );
}

function renderSunTile(data) {
  const sunrise = data.daily.sunrise[0];
  const sunset = data.daily.sunset[0];
  const now = minutesOfDay(data.current.time);
  const start = minutesOfDay(sunrise);
  const end = minutesOfDay(sunset);
  const fraction = end > start ? (now - start) / (end - start) : null;

  tileEls.sun.replaceChildren(
    makeArcLabels(TEXT[lang].sunrise, formatTime(sunrise), TEXT[lang].sunset, formatTime(sunset)),
    makeArc(fraction, "arc-sun", false)
  );
}

function renderMoonTile(place, data) {
  const offsetMs = data.utc_offset_seconds * 1000;
  const { rise, set } = Moon.getTimes(new Date(), place.latitude, place.longitude);

  const formatInstant = (date) => {
    if (!date) {
      return "--";
    }

    return new Date(date.getTime() + offsetMs).toLocaleTimeString(getLocale(), {
      hour: "numeric",
      minute: "2-digit",
      timeZone: "UTC"
    });
  };

  const now = Date.now();
  const fraction = rise && set && set > rise ? (now - rise) / (set - rise) : null;

  tileEls.moon.replaceChildren(
    makeArcLabels(TEXT[lang].moonrise, formatInstant(rise), TEXT[lang].moonset, formatInstant(set)),
    makeArc(fraction, "arc-moon", true)
  );
}

function renderTiles(place, data, air) {
  renderTempTile(data);
  renderFeelsTile(data);
  renderWindTile(data);
  renderHumidityTile(data);
  renderUvTile(data);
  renderAirTile(air);
  renderDewTile(data);
  renderPressureTile(data);
  renderVisibilityTile(data);
  renderPhaseTile();
  renderSunTile(data);
  renderMoonTile(place, data);
}

// ===== Messages =====
const MESSAGES = {
  en: {
    "loading": "Loading weather",
    "not-found": "City not found. Check the spelling and try again.",
    "network": "Couldn't load the weather. Check your connection and try again.",
    "location-denied": "Location access is off. Allow it in your browser settings, or search for a city.",
    "location-failed": "Couldn't find your location. Try again or search for a city.",
    "location-unsupported": "Your browser doesn't support location. Search for a city instead."
  },
  ar: {
    "loading": "جارٍ تحميل الطقس",
    "not-found": "لم يتم العثور على المدينة. تحقق من الإملاء وحاول مرة أخرى.",
    "network": "تعذّر تحميل الطقس. تحقق من اتصالك وحاول مرة أخرى.",
    "location-denied": "الوصول إلى الموقع متوقف. اسمح به من إعدادات المتصفح، أو ابحث عن مدينة.",
    "location-failed": "تعذّر تحديد موقعك. حاول مرة أخرى أو ابحث عن مدينة.",
    "location-unsupported": "متصفحك لا يدعم تحديد الموقع. ابحث عن مدينة بدلًا من ذلك."
  }
};

let statusKey = "";

function showStatus(key) {
  statusKey = key;
  statusEl.textContent = key ? MESSAGES[lang][key] : "";
}

// ===== Load weather =====
let isLoading = false;

async function loadPlace(place) {
  const [data, air] = await Promise.all([
    getWeather(place.latitude, place.longitude),
    getAirQuality(place.latitude, place.longitude)
  ]);

  currentPlace = place;
  renderCurrent(place, data);
  renderAlerts(place, data, air);
  renderHourly(data);
  renderDaily(data);
  renderTiles(place, data, air);

  localStorage.setItem("place", JSON.stringify(place));
}

async function runLoad(getPlace) {
  if (isLoading) {
    return;
  }

  isLoading = true;
  showStatus("loading");

  try {
    const place = await getPlace();
    await loadPlace(place);
    showStatus("");
    return true;
  } catch (error) {
    console.error(error);
    showStatus(MESSAGES[lang][error.message] ? error.message : "network");
    return false;
  } finally {
    isLoading = false;
  }
}

function getSavedPlace() {
  try {
    const saved = JSON.parse(localStorage.getItem("place"));

    if (
      typeof saved.name === "string" &&
      saved.name.length <= 100 &&
      Number.isFinite(saved.latitude) &&
      Number.isFinite(saved.longitude)
    ) {
      return saved;
    }
  } catch {
    // Nothing saved yet, or the saved value is broken
  }

  return null;
}

// ===== Search =====
searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  closeSuggestions();

  const name = cityInput.value.trim();

  if (name === "") {
    return;
  }

  runLoad(() => findCity(name)).then((ok) => {
    if (ok) {
      cityInput.value = "";
    }
  });
});

// ===== City suggestions =====
const suggestionsEl = document.getElementById("suggestions");
let suggestions = [];
let activeIndex = -1;
let suggestTimer = null;
let suggestController = null;

function placeLabel(place) {
  const parts = [place.name];

  if (place.region && place.region !== place.name) {
    parts.push(place.region);
  }

  if (place.country) {
    parts.push(place.country);
  }

  return parts.join(lang === "ar" ? "، " : ", ");
}

function closeSuggestions() {
  clearTimeout(suggestTimer);

  if (suggestController) {
    suggestController.abort();
  }

  suggestions = [];
  activeIndex = -1;
  suggestionsEl.replaceChildren();
  suggestionsEl.hidden = true;
  cityInput.setAttribute("aria-expanded", "false");
  cityInput.removeAttribute("aria-activedescendant");
}

function renderSuggestions() {
  suggestionsEl.replaceChildren();

  if (suggestions.length === 0) {
    closeSuggestions();
    return;
  }

  suggestions.forEach((place, i) => {
    const option = document.createElement("li");
    option.id = `suggestion-${i}`;
    option.className = "suggestion";
    option.setAttribute("role", "option");
    option.setAttribute("aria-selected", i === activeIndex);
    option.textContent = placeLabel(place);

    option.addEventListener("mousedown", (event) => event.preventDefault());
    option.addEventListener("click", () => chooseSuggestion(i));

    suggestionsEl.appendChild(option);
  });

  suggestionsEl.hidden = false;
  cityInput.setAttribute("aria-expanded", "true");

  if (activeIndex >= 0) {
    cityInput.setAttribute("aria-activedescendant", `suggestion-${activeIndex}`);
  } else {
    cityInput.removeAttribute("aria-activedescendant");
  }
}

function chooseSuggestion(index) {
  const place = suggestions[index];

  closeSuggestions();
  cityInput.value = "";
  runLoad(async () => place);
}

cityInput.addEventListener("input", () => {
  const query = cityInput.value.trim();

  clearTimeout(suggestTimer);

  if (suggestController) {
    suggestController.abort();
  }

  if (query.length < 2) {
    closeSuggestions();
    return;
  }

  suggestTimer = setTimeout(async () => {
    suggestController = new AbortController();

    try {
      suggestions = await searchCities(query, 5, suggestController.signal);
      activeIndex = -1;
      renderSuggestions();
    } catch (error) {
      if (error.name !== "AbortError") {
        closeSuggestions();
      }
    }
  }, 300);
});

cityInput.addEventListener("keydown", (event) => {
  if (suggestions.length === 0) {
    return;
  }

  if (event.key === "ArrowDown") {
    event.preventDefault();
    activeIndex = (activeIndex + 1) % suggestions.length;
    renderSuggestions();
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    activeIndex = activeIndex <= 0 ? suggestions.length - 1 : activeIndex - 1;
    renderSuggestions();
  } else if (event.key === "Enter" && activeIndex >= 0) {
    event.preventDefault();
    chooseSuggestion(activeIndex);
  } else if (event.key === "Escape") {
    closeSuggestions();
  }
});

cityInput.addEventListener("blur", closeSuggestions);

// ===== My location =====
function getMyLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("location-unsupported"));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          name: "",
          isMyLocation: true,
          latitude: Math.round(position.coords.latitude * 100) / 100,
          longitude: Math.round(position.coords.longitude * 100) / 100
        });
      },
      (error) => {
        const reason = error.code === error.PERMISSION_DENIED ? "location-denied" : "location-failed";
        reject(new Error(reason));
      },
      { timeout: 10000, maximumAge: 600000 }
    );
  });
}

locationBtn.addEventListener("click", () => {
  runLoad(getMyLocation);
});

// ===== Unit buttons =====
function updateUnitButtons() {
  const isArabic = lang === "ar";

  celsiusBtn.textContent = isArabic ? "°م" : "°C";
  fahrenheitBtn.textContent = isArabic ? "°ف" : "°F";

  celsiusBtn.setAttribute("aria-pressed", unit === "celsius");
  fahrenheitBtn.setAttribute("aria-pressed", unit === "fahrenheit");
}

async function setUnit(newUnit) {
  if (newUnit === unit || isLoading || !currentPlace) {
    return;
  }

  const previousUnit = unit;
  unit = newUnit;

  const ok = await runLoad(async () => currentPlace);

  if (ok) {
    localStorage.setItem("unit", unit);
  } else {
    unit = previousUnit;
  }

  updateUnitButtons();
}

celsiusBtn.addEventListener("click", () => setUnit("celsius"));
fahrenheitBtn.addEventListener("click", () => setUnit("fahrenheit"));

// ===== Language =====
const TEXT = {
  en: {
    searchLabel: "Search for a city",
    searchPlaceholder: "Search for a city",
    searchBtn: "Search",
    myLocation: "My location",
    loading: "Loading weather",
    high: "H:",
    low: "L:",
    updated: "Updated",
    hourly: "Hourly forecast",
    daily: "7-day forecast",
    details: "Details",
    feelsLike: "Feels like",
    humidity: "Humidity",
    wind: "Wind",
    uv: "UV index",
    sunrise: "Sunrise",
    sunset: "Sunset",
    dataBy: "Weather data by",
    privacy: "Privacy",
    terms: "Terms",
    legal: "Legal",
    appName: "Weather",
    alertsTitle: "Weather alerts",
    alertsNote: "Forecast alert, not an official warning. For official warnings, check",
    alertNow: "Now",
    alertFrom: "From {time}",
    alertTomorrow: "Tomorrow from {time}",
    unitGroup: "Temperature unit",
    tempTitle: "Temperature",
    airQuality: "Air quality",
    dewPoint: "Dew point",
    pressure: "Pressure",
    visibility: "Visibility",
    moonPhase: "Moon phase",
    sunTitle: "Sunrise and sunset",
    moonTitle: "Moonrise and moonset",
    moonrise: "Moonrise",
    moonset: "Moonset",
    warmer: "Warmer than actual",
    cooler: "Cooler than actual",
    similar: "Close to actual",
    dry: "Dry",
    comfortable: "Comfortable",
    humid: "Humid",
    oppressive: "Oppressive",
    rising: "Rising",
    falling: "Falling",
    steady: "Steady",
    notAvailable: "Not available",
    visVeryPoor: "Very poor",
    visPoor: "Poor",
    visModerate: "Moderate",
    visGood: "Good",
    lit: "{value} lit",
    hpa: "hPa",
    km: "km",
    mi: "mi"
  },
  ar: {
    searchLabel: "ابحث عن مدينة",
    searchPlaceholder: "ابحث عن مدينة",
    searchBtn: "بحث",
    myLocation: "موقعي",
    loading: "جارٍ تحميل الطقس",
    high: "ع:",
    low: "ص:",
    updated: "آخر تحديث",
    hourly: "توقعات كل ساعة",
    daily: "توقعات ٧ أيام",
    details: "التفاصيل",
    feelsLike: "درجة الإحساس",
    humidity: "الرطوبة",
    wind: "الرياح",
    uv: "مؤشر الأشعة فوق البنفسجية",
    sunrise: "الشروق",
    sunset: "الغروب",
    dataBy: "بيانات الطقس من",
    privacy: "الخصوصية",
    terms: "الشروط",
    legal: "روابط قانونية",
    appName: "الطقس",
    alertsTitle: "تنبيهات الطقس",
    alertsNote: "تنبيه مبني على التوقعات وليس تحذيرًا رسميًا. للتحذيرات الرسمية راجع",
    alertNow: "الآن",
    alertFrom: "من {time}",
    alertTomorrow: "غدًا من {time}",
    unitGroup: "وحدة الحرارة",
    tempTitle: "درجة الحرارة",
    airQuality: "جودة الهواء",
    dewPoint: "نقطة الندى",
    pressure: "الضغط الجوي",
    visibility: "مدى الرؤية",
    moonPhase: "طور القمر",
    sunTitle: "الشروق والغروب",
    moonTitle: "شروق القمر وغروبه",
    moonrise: "شروق القمر",
    moonset: "غروب القمر",
    warmer: "أدفأ من الفعلية",
    cooler: "أبرد من الفعلية",
    similar: "قريبة من الفعلية",
    dry: "جاف",
    comfortable: "مريح",
    humid: "رطب",
    oppressive: "خانق",
    rising: "يرتفع",
    falling: "ينخفض",
    steady: "مستقر",
    notAvailable: "غير متوفر",
    visVeryPoor: "ضعيفة جدًا",
    visPoor: "ضعيفة",
    visModerate: "متوسطة",
    visGood: "جيدة",
    lit: "مضاء {value}",
    hpa: "hPa",
    km: "كم",
    mi: "ميل"
  }
};

function applyLanguage() {
  const isArabic = lang === "ar";

  document.documentElement.lang = lang;
  document.documentElement.dir = isArabic ? "rtl" : "ltr";

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = TEXT[lang][el.dataset.i18n];
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    el.placeholder = TEXT[lang][el.dataset.i18nPlaceholder];
  });

  document.querySelectorAll("[data-i18n-label]").forEach((el) => {
    el.setAttribute("aria-label", TEXT[lang][el.dataset.i18nLabel]);
  });

  langBtn.textContent = isArabic ? "EN" : "ع";
  langBtn.lang = isArabic ? "en" : "ar";
  langBtn.setAttribute("aria-label", isArabic ? "Switch to English" : "التبديل إلى العربية");

  updateUnitButtons();
  showStatus(statusKey);
}

langBtn.addEventListener("click", () => {
  if (isLoading) {
    return;
  }

  lang = lang === "en" ? "ar" : "en";
  localStorage.setItem("lang", lang);
  applyLanguage();

  if (currentPlace) {
    runLoad(async () => currentPlace);
  }
});

// ===== Start =====
applyLanguage();

const savedPlace = getSavedPlace();

if (savedPlace) {
  runLoad(async () => savedPlace);
} else {
  runLoad(() => findCity(DEFAULT_CITY));
}