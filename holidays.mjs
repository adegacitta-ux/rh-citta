// Feriados que valem para o Città (Limeira/SP) e regra de "domingo ou feriado".
// A lista padrão é calculada aqui (sem API paga): nacionais + estadual de SP +
// municipais de Limeira (edital TJ-SP 2026: Sexta-Feira Santa, Corpus Christi, 15/09 e 20/11).
// O RH pode acrescentar datas (ex.: Carnaval, ponto facultativo) ou tirar alguma da lista,
// gravado em app_settings/holidays = { added: [{date, name}], removed: [date] }.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const FIXED = [
  ["01-01", "Confraternização Universal"],
  ["04-21", "Tiradentes"],
  ["05-01", "Dia do Trabalho"],
  ["07-09", "Revolução Constitucionalista (SP)"],
  ["09-07", "Independência do Brasil"],
  ["09-15", "Aniversário de Limeira"],
  ["10-12", "Nossa Senhora Aparecida"],
  ["11-02", "Finados"],
  ["11-15", "Proclamação da República"],
  ["11-20", "Dia da Consciência Negra"],
  ["12-25", "Natal"],
];

function pad(n) {
  return String(n).padStart(2, "0");
}

function dateKeyUTC(date) {
  return date.getUTCFullYear() + "-" + pad(date.getUTCMonth() + 1) + "-" + pad(date.getUTCDate());
}

// Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher), em "AAAA-MM-DD".
export function easterDate(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return year + "-" + pad(month) + "-" + pad(day);
}

function shiftDays(dateKey, days) {
  const date = new Date(dateKey + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return dateKeyUTC(date);
}

// Lista padrão de Limeira/SP para o ano, em ordem de data.
export function defaultHolidays(year) {
  const y = Number(year);
  if (!Number.isInteger(y) || y < 2000 || y > 2100) return [];
  const easter = easterDate(y);
  return [
    ...FIXED.map(([md, name]) => ({ date: y + "-" + md, name })),
    { date: shiftDays(easter, -2), name: "Sexta-Feira Santa" },
    { date: shiftDays(easter, 60), name: "Corpus Christi" },
  ].sort((a, b) => a.date.localeCompare(b.date));
}

export function normalizeHolidaySettings(raw) {
  const added = new Map();
  for (const item of Array.isArray(raw?.added) ? raw.added : []) {
    if (item && DATE_RE.test(item.date || "")) added.set(item.date, { date: item.date, name: String(item.name || "Feriado").trim().slice(0, 60) || "Feriado" });
  }
  const removed = [...new Set((Array.isArray(raw?.removed) ? raw.removed : []).filter((d) => DATE_RE.test(d || "")))].sort();
  return { added: [...added.values()].sort((a, b) => a.date.localeCompare(b.date)), removed };
}

// Feriados do ano já com os ajustes do RH. Cada item: {date, name, custom, removed}.
// Os removidos continuam na lista (removed: true) para o RH poder desfazer.
export function holidaysForYear(year, settings) {
  const s = normalizeHolidaySettings(settings);
  const removed = new Set(s.removed);
  const byDate = new Map(defaultHolidays(year).map((h) => [h.date, { ...h, custom: false, removed: removed.has(h.date) }]));
  for (const h of s.added) {
    if (!h.date.startsWith(String(year) + "-")) continue;
    byDate.set(h.date, { ...h, custom: true, removed: false });
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function isSunday(dateKey) {
  return DATE_RE.test(dateKey || "") && new Date(dateKey + "T12:00:00Z").getUTCDay() === 0;
}

// Nome do feriado na data (ou null).
export function holidayName(dateKey, settings) {
  if (!DATE_RE.test(dateKey || "")) return null;
  const found = holidaysForYear(Number(dateKey.slice(0, 4)), settings).find((h) => h.date === dateKey && !h.removed);
  return found ? found.name : null;
}

// Tipo do dia para o valor-hora: "holiday", "sunday" ou null (dia normal).
// O dia é a data da noite em que o turno começou (mesma regra do resto do app).
export function specialDayType(dateKey, settings) {
  if (holidayName(dateKey, settings)) return "holiday";
  if (isSunday(dateKey)) return "sunday";
  return null;
}

// Função pronta para buildPayDays: date -> "holiday" | "sunday" | null.
export function makeSpecialDayResolver(settings) {
  const cache = new Map();
  return (dateKey) => {
    if (!cache.has(dateKey)) cache.set(dateKey, specialDayType(dateKey, settings));
    return cache.get(dateKey);
  };
}

export function specialDayLabel(type) {
  return type === "holiday" ? "feriado" : type === "sunday" ? "domingo" : "";
}
