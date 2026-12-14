import test from "node:test";
import assert from "node:assert/strict";
import { weatherUrl, weatherIcon, rainLevel, rainLabel, eveningHours, summarizeHours, buildForecast, readWeatherCache, writeWeatherCache, saoPauloIso, weekdayShort, WEATHER_CACHE_MS } from "./weather.mjs";

// Resposta no formato da Open-Meteo: 3 dias de horas + diário.
function fixture() {
  const days = ["2026-12-14", "2026-12-15", "2026-12-16"];
  const hourly = { time: [], temperature_2m: [], precipitation_probability: [], precipitation: [], weather_code: [] };
  for (const d of days) for (let h = 0; h < 24; h++) {
    hourly.time.push(`${d}T${String(h).padStart(2, "0")}:00`);
    hourly.temperature_2m.push(20 + (h > 12 && h < 18 ? 8 : 0));
    const rainy = d === "2026-12-14" && h >= 20 && h <= 22;
    hourly.precipitation_probability.push(rainy ? (h === 21 ? 80 : 50) : 5);
    hourly.precipitation.push(rainy ? 1.2 : 0);
    hourly.weather_code.push(rainy ? 63 : 1);
  }
  // 0h do dia 15 ainda é a noite do 14
  hourly.precipitation_probability[24] = 40; hourly.precipitation[24] = 0.5;
  const daily = { time: days, weather_code: [63, 1, 95], temperature_2m_max: [28.4, 30, 26], temperature_2m_min: [19.6, 20, 18], precipitation_sum: [4.1, 0, 15], precipitation_probability_max: [80, 5, 90] };
  return { hourly, daily };
}

test("URL usa Limeira, fuso de São Paulo e 8 dias, sem chave", () => {
  const u = new URL(weatherUrl());
  assert.equal(u.host, "api.open-meteo.com");
  assert.equal(u.searchParams.get("timezone"), "America/Sao_Paulo");
  assert.equal(u.searchParams.get("forecast_days"), "8");
  assert.equal(u.searchParams.get("latitude"), "-22.5647");
  assert.ok(!u.search.includes("apikey"));
});

test("ícones e níveis de chuva", () => {
  assert.equal(weatherIcon(0), "☀️");
  assert.equal(weatherIcon(0, true), "🌙");
  assert.equal(weatherIcon(63), "🌧️");
  assert.equal(weatherIcon(96), "⛈️");
  assert.equal(rainLevel({ prob: 10, mm: 0 }), "none");
  assert.equal(rainLevel({ prob: 40, mm: 0 }), "maybe");
  assert.equal(rainLevel({ prob: 70, mm: 0 }), "likely");
  assert.equal(rainLevel({ prob: 20, mm: 12 }), "heavy");
  assert.equal(rainLevel({ prob: 50, code: 95 }), "heavy");
  assert.equal(rainLabel("likely"), "Chuva provável");
});

test("noite = 17h até 0h59 do dia seguinte", () => {
  const h = eveningHours(fixture().hourly, "2026-12-14");
  assert.equal(h.length, 8);
  assert.equal(h[0].time, "2026-12-14T17:00");
  assert.equal(h.at(-1).time, "2026-12-15T00:00");
});

test("noite a partir de agora ignora horas que já passaram", () => {
  const h = eveningHours(fixture().hourly, "2026-12-14", "2026-12-14T21:40");
  assert.deepEqual(h.map((x) => x.hour), [21, 22, 23, 0]);
});

test("resumo da noite: maior chance, soma de mm e hora de pico", () => {
  const s = summarizeHours(eveningHours(fixture().hourly, "2026-12-14"));
  assert.equal(s.prob, 80);
  assert.equal(s.mm, 4.1);
  assert.equal(s.peakHour, 21);
  assert.equal(s.code, 63);
  assert.equal(s.level, "likely");
  assert.equal(summarizeHours([]), null);
});

test("previsão de hoje e da semana", () => {
  const f = buildForecast(fixture(), "2026-12-14", "2026-12-14T19:05");
  assert.equal(f.today.tempMax, 28);
  assert.equal(f.today.tempMin, 20);
  assert.equal(f.tonight.prob, 80);
  assert.equal(f.tonightHours[0].hour, 19);
  assert.equal(f.week.length, 2);
  assert.equal(f.week[0].weekday, "Ter");
  assert.equal(f.week[0].level, "none");
  assert.equal(f.week[1].level, "heavy");
  assert.ok(f.week[0].evening);
});

test("madrugada: até 6h ainda mostra a noite anterior", () => {
  const f = buildForecast(fixture(), "2026-12-14", "2026-12-15T00:30");
  assert.deepEqual(f.tonightHours.map((x) => x.hour), [0]);
  assert.equal(f.tonightOver, false);
  const late = buildForecast(fixture(), "2026-12-14", "2026-12-15T03:00");
  assert.equal(late.tonightOver, true);
  assert.equal(late.tonight, null);
});

test("noite fora da previsão devolve null", () => {
  assert.equal(buildForecast(fixture(), "2027-01-01"), null);
  assert.equal(buildForecast({}, "2026-12-14"), null);
});

test("cache de 30 minutos", () => {
  const raw = writeWeatherCache({ a: 1 }, 1000);
  assert.equal(readWeatherCache(raw, 1000 + WEATHER_CACHE_MS - 1).fresh, true);
  assert.equal(readWeatherCache(raw, 1000 + WEATHER_CACHE_MS + 1).fresh, false);
  assert.equal(readWeatherCache("lixo", 0), null);
  assert.equal(readWeatherCache(null, 0), null);
});

test("hora de São Paulo e dia da semana", () => {
  assert.equal(saoPauloIso(new Date("2026-12-14T00:30:00Z")), "2026-12-13T21:30");
  assert.equal(weekdayShort("2026-12-14"), "Seg");
});
