import test from "node:test";
import assert from "node:assert/strict";
import { easterDate, defaultHolidays, holidaysForYear, holidayName, specialDayType, makeSpecialDayResolver, isSunday } from "./holidays.mjs";

test("Páscoa e feriados móveis", () => {
  assert.equal(easterDate(2026), "2026-04-05");
  assert.equal(easterDate(2027), "2027-03-28");
  const h2026 = defaultHolidays(2026);
  assert.ok(h2026.some((h) => h.date === "2026-04-03" && h.name === "Sexta-Feira Santa"));
  assert.ok(h2026.some((h) => h.date === "2026-06-04" && h.name === "Corpus Christi"));
});

test("lista de Limeira tem nacionais, SP e municipais", () => {
  const dates = defaultHolidays(2026).map((h) => h.date);
  for (const d of ["2026-01-01", "2026-04-21", "2026-05-01", "2026-07-09", "2026-09-07", "2026-09-15", "2026-10-12", "2026-11-02", "2026-11-15", "2026-11-20", "2026-12-25"]) assert.ok(dates.includes(d), d);
  assert.equal(dates.length, 13);
});

test("ajustes do RH: acrescentar e tirar datas", () => {
  const settings = { added: [{ date: "2026-02-17", name: "Carnaval" }], removed: ["2026-11-02"] };
  assert.equal(holidayName("2026-02-17", settings), "Carnaval");
  assert.equal(holidayName("2026-11-02", settings), null);
  assert.equal(holidayName("2026-11-02", null), "Finados");
  const list = holidaysForYear(2026, settings);
  assert.equal(list.find((h) => h.date === "2026-11-02").removed, true);
  assert.equal(list.find((h) => h.date === "2026-02-17").custom, true);
});

test("tipo do dia: feriado, domingo ou normal", () => {
  assert.equal(isSunday("2026-12-13"), true);
  assert.equal(specialDayType("2026-12-13", null), "sunday");
  assert.equal(specialDayType("2026-12-25", null), "holiday");
  assert.equal(specialDayType("2026-12-12", null), null);
  const r = makeSpecialDayResolver({ removed: ["2026-12-25"] });
  assert.equal(r("2026-12-25"), null);
});
