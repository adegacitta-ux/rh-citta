// Previsão do tempo de Limeira-SP para a tela Hoje.
// Fonte: Open-Meteo (grátis, sem chave, sem custo de plano). Os horários vêm no fuso de São Paulo.
// A noite do boteco conta das 17h até a 1h do dia seguinte.

export const WEATHER_PLACE = "Limeira-SP";
export const WEATHER_LAT = -22.5647;
export const WEATHER_LON = -47.4017;
export const WEATHER_CACHE_KEY = "rhCittaWeather:v1";
export const WEATHER_CACHE_MS = 30 * 60 * 1000;
export const EVENING_START_HOUR = 17;
export const EVENING_END_HOUR = 1; // até 1h da madrugada (exclusivo: 17h…00h)

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function weatherUrl(days = 8) {
  const p = new URLSearchParams({
    latitude: String(WEATHER_LAT),
    longitude: String(WEATHER_LON),
    hourly: "temperature_2m,precipitation_probability,precipitation,weather_code",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max",
    timezone: "America/Sao_Paulo",
    forecast_days: String(days),
  });
  return "https://api.open-meteo.com/v1/forecast?" + p.toString();
}

// Código WMO → ícone e texto curto. À noite, céu limpo vira lua.
export function weatherIcon(code, night = false) {
  const c = Number(code);
  if (c >= 95) return "⛈️";
  if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return "🌧️";
  if (c >= 51 && c <= 57) return "🌦️";
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return "🌨️";
  if (c === 45 || c === 48) return "🌫️";
  if (c === 3) return "☁️";
  if (c === 2) return night ? "☁️" : "⛅";
  return night ? "🌙" : "☀️";
}

// Nível de chuva para destacar o cartão: none | maybe | likely | heavy.
export function rainLevel({ prob = 0, mm = 0, code = 0 } = {}) {
  const c = Number(code);
  if (mm >= 10 || c >= 95 || c === 65 || c === 82) return "heavy";
  if (prob >= 60 || mm >= 2) return "likely";
  if (prob >= 30 || mm >= 0.3) return "maybe";
  return "none";
}

export function rainLabel(level) {
  return { heavy: "Chuva forte", likely: "Chuva provável", maybe: "Pode chover", none: "Sem chuva prevista" }[level] || "";
}

const round1 = (n) => Math.round(n * 10) / 10;
const dateOf = (iso) => iso.slice(0, 10);
const hourOf = (iso) => Number(iso.slice(11, 13));

function addDays(dateKey, n) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

export function weekdayShort(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

// Horas da noite de `night` (17h dessa data até 0h59 do dia seguinte), a partir de `fromIso` se dado.
export function eveningHours(hourly, night, fromIso = "") {
  const next = addDays(night, 1);
  const out = [];
  const t = hourly?.time || [];
  for (let i = 0; i < t.length; i++) {
    const iso = t[i];
    const d = dateOf(iso), h = hourOf(iso);
    const inside = (d === night && h >= EVENING_START_HOUR) || (d === next && h < EVENING_END_HOUR);
    if (!inside) continue;
    if (fromIso && iso.slice(0, 13) < fromIso.slice(0, 13)) continue;
    out.push({
      time: iso,
      hour: h,
      temp: Number(hourly.temperature_2m?.[i]),
      prob: Number(hourly.precipitation_probability?.[i]) || 0,
      mm: Number(hourly.precipitation?.[i]) || 0,
      code: Number(hourly.weather_code?.[i]) || 0,
    });
  }
  return out;
}

// Resume um conjunto de horas: maior chance, soma de mm, pior tempo e a hora com mais chance.
export function summarizeHours(hours) {
  if (!hours.length) return null;
  let prob = 0, mm = 0, code = 0, peak = hours[0];
  let tMin = Infinity, tMax = -Infinity;
  for (const h of hours) {
    if (h.prob > prob) { prob = h.prob; peak = h; }
    mm += h.mm;
    if (severity(h.code) > severity(code)) code = h.code;
    if (Number.isFinite(h.temp)) { tMin = Math.min(tMin, h.temp); tMax = Math.max(tMax, h.temp); }
  }
  mm = round1(mm);
  return {
    prob, mm, code,
    peakHour: prob > 0 ? peak.hour : null,
    tempMin: Number.isFinite(tMin) ? Math.round(tMin) : null,
    tempMax: Number.isFinite(tMax) ? Math.round(tMax) : null,
    level: rainLevel({ prob, mm, code }),
  };
}

function severity(code) {
  const c = Number(code);
  if (c >= 95) return 6;
  if (c === 65 || c === 82) return 5;
  if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return 4;
  if (c >= 51 && c <= 57) return 3;
  if (c === 45 || c === 48) return 2;
  if (c === 3) return 1;
  return 0;
}

// Monta o que a tela mostra: hoje (dia inteiro + noite, só as horas que faltam) e os próximos dias.
// `night` = data da noite atual (até 6h vale a noite anterior). `nowIso` = "AAAA-MM-DDTHH:MM" em São Paulo.
export function buildForecast(data, night, nowIso = "") {
  const daily = data?.daily || {};
  const dayIdx = (daily.time || []).indexOf(night);
  const dayRow = (i) => {
    const date = daily.time[i];
    const evening = summarizeHours(eveningHours(data.hourly, date));
    const prob = Number(daily.precipitation_probability_max?.[i]) || 0;
    const mm = round1(Number(daily.precipitation_sum?.[i]) || 0);
    const code = Number(daily.weather_code?.[i]) || 0;
    return {
      date,
      weekday: weekdayShort(date),
      label: date.slice(8, 10) + "/" + date.slice(5, 7),
      icon: weatherIcon(code),
      tempMax: Math.round(Number(daily.temperature_2m_max?.[i])),
      tempMin: Math.round(Number(daily.temperature_2m_min?.[i])),
      prob, mm, code,
      level: rainLevel({ prob, mm, code }),
      evening,
    };
  };
  if (dayIdx < 0) return null;
  const today = dayRow(dayIdx);
  const tonightHours = eveningHours(data.hourly, night, nowIso);
  const tonight = summarizeHours(tonightHours);
  const week = [];
  for (let i = dayIdx + 1; i < (daily.time || []).length && week.length < 7; i++) week.push(dayRow(i));
  return { place: WEATHER_PLACE, night, today, tonight, tonightHours, tonightOver: !tonightHours.length, week };
}

export function readWeatherCache(raw, nowMs) {
  try {
    const c = JSON.parse(raw || "null");
    if (!c || !c.at || !c.data) return null;
    return { data: c.data, at: c.at, fresh: nowMs - c.at < WEATHER_CACHE_MS };
  } catch { return null; }
}

export function writeWeatherCache(data, nowMs) {
  return JSON.stringify({ at: nowMs, data });
}

// "AAAA-MM-DDTHH:MM" no fuso de São Paulo.
export function saoPauloIso(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const v = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${v.year}-${v.month}-${v.day}T${v.hour}:${v.minute}`;
}
