import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWhatsAppPhone, buildShiftWhatsAppMessage, shiftWhatsAppLink } from "./whatsapp.mjs";

test("normalizes Brazilian phones to 55 + DDD + number", () => {
  assert.equal(normalizeWhatsAppPhone("(19) 99999-8888"), "5519999998888");
  assert.equal(normalizeWhatsAppPhone("019 99999-8888"), "5519999998888");
  assert.equal(normalizeWhatsAppPhone("+55 19 99999-8888"), "5519999998888");
  assert.equal(normalizeWhatsAppPhone("19 3333-4444"), "551933334444");
  assert.equal(normalizeWhatsAppPhone("99999-8888"), "");
  assert.equal(normalizeWhatsAppPhone(""), "");
  assert.equal(normalizeWhatsAppPhone(undefined), "");
});

test("builds the shift message with weekday, overnight time and role", () => {
  const text = buildShiftWhatsAppMessage({ name: "Maria Souza", date: "2026-12-12", start: "18:00", end: "02:00", role: "salão", appUrl: "https://x.test/" });
  assert.match(text, /^Oi, Maria! Você foi escalado\(a\)/);
  assert.match(text, /sábado, 12\/12/);
  assert.match(text, /18:00 às 02:00 \(termina no dia seguinte\)/);
  assert.match(text, /salão/);
  assert.match(text, /https:\/\/x\.test\//);
});

test("omits time and role when not informed", () => {
  const text = buildShiftWhatsAppMessage({ name: "", date: "2026-12-14" });
  assert.match(text, /^Oi! /);
  assert.match(text, /segunda, 14\/12/);
  assert.doesNotMatch(text, /🕒|📍/);
});

test("link is empty without a valid phone and encodes the text", () => {
  assert.equal(shiftWhatsAppLink("123", "oi"), "");
  assert.equal(shiftWhatsAppLink("(19) 99999-8888", "oi & tchau"), "https://wa.me/5519999998888?text=oi%20%26%20tchau");
});

import { buildDayGroupWhatsAppMessage, groupWhatsAppLink } from "./whatsapp.mjs";

test("group message lists everyone of the day", () => {
  const text = buildDayGroupWhatsAppMessage({ date: "2026-12-12", people: [
    { name: "Maria Souza", start: "18:00", end: "02:00", role: "salão" },
    { name: "João", start: "", end: "" },
  ], appUrl: "https://x.test/" });
  assert.match(text, /^📣 Escala do Città — sábado, 12\/12/);
  assert.match(text, /• Maria Souza — 18:00 às 02:00 \(dia seguinte\) — salão/);
  assert.match(text, /• João — horário a combinar/);
  assert.match(text, /https:\/\/x\.test\//);
  assert.equal(groupWhatsAppLink("a b"), "https://wa.me/?text=a%20b");
});

test("builds one message with all the month's dates", async () => {
  const { buildMultiShiftWhatsAppMessage } = await import("./whatsapp.mjs");
  const text = buildMultiShiftWhatsAppMessage({ name: "Júlia Lima", dates: ["2026-12-24", "2026-12-17"], start: "18:00", end: "02:00", role: "bar" });
  assert.match(text, /^Oi, Júlia! Você foi escalado\(a\) para trabalhar no Città nestes dias:/);
  assert.ok(text.indexOf("quinta, 17/12") < text.indexOf("quinta, 24/12"));
  assert.match(text, /18:00 às 02:00 \(termina no dia seguinte\)/);
  assert.match(text, /Confirme cada dia no app/);
});

test("month notice: same time shown once, days in order", async () => {
  const { buildMonthScheduleWhatsAppMessage } = await import("./whatsapp.mjs");
  const text = buildMonthScheduleWhatsAppMessage({ name: "Júlia Lima", monthLabel: "Dezembro", shifts: [
    { date: "2026-12-24", start: "18:00", end: "02:00", role: "bar" },
    { date: "2026-12-17", start: "18:00", end: "02:00", role: "bar" },
  ], appUrl: "https://x.test/" });
  assert.match(text, /^Oi, Júlia! Sua escala no Città em Dezembro:/);
  assert.ok(text.indexOf("quinta, 17/12") < text.indexOf("quinta, 24/12"));
  assert.equal(text.match(/🕒/g).length, 1);
  assert.match(text, /📍 bar/);
  assert.match(text, /Confirme cada dia no app.*https:\/\/x\.test\//);
});

test("month notice: different times go on each day", async () => {
  const { buildMonthScheduleWhatsAppMessage } = await import("./whatsapp.mjs");
  const text = buildMonthScheduleWhatsAppMessage({ name: "Ana", shifts: [
    { date: "2026-12-12", start: "18:00", end: "02:00" },
    { date: "2026-12-13", start: "12:00", end: "18:00" },
  ] });
  assert.match(text, /sábado, 12\/12 — 18:00 às 02:00 \(termina no dia seguinte\)/);
  assert.match(text, /domingo, 13\/12 — 12:00 às 18:00/);
  assert.doesNotMatch(text, /🕒/);
});

test("month group message lists first names per day", async () => {
  const { buildMonthGroupWhatsAppMessage } = await import("./whatsapp.mjs");
  const text = buildMonthGroupWhatsAppMessage({ monthLabel: "Dezembro", days: [
    { date: "2026-12-13", people: [{ name: "Ana Paula" }] },
    { date: "2026-12-12", people: [{ name: "Maria Souza" }, { name: "João" }] },
  ] });
  assert.match(text, /^📣 Escala do Città — Dezembro/);
  assert.match(text, /sábado, 12\/12: Maria, João\n📅 domingo, 13\/12: Ana/);
});

import { buildMultiShiftWhatsAppMessage as multiMsg, buildMonthScheduleWhatsAppMessage as monthMsg } from "./whatsapp.mjs";
test("mensagem de escala fixa já confirmada não pede Vou/Não vou", () => {
  const fixed = multiMsg({ name: "Keyse", dates: ["2026-12-13"], confirmed: true });
  assert.match(fixed, /Já está confirmado/);
  assert.doesNotMatch(fixed, /Vou ou Não vou/);
  assert.match(multiMsg({ name: "Keyse", dates: ["2026-12-13"] }), /Vou ou Não vou/);
  assert.match(monthMsg({ name: "K", shifts: [{ date: "2026-12-13", responseStatus: "confirmed" }] }), /Já está confirmado/);
  assert.match(monthMsg({ name: "K", shifts: [{ date: "2026-12-13", responseStatus: "confirmed" }, { date: "2026-12-14" }] }), /Vou ou Não vou/);
});

test("payment message has first name, value, days and app link", async () => {
  const { buildPaymentWhatsAppMessage } = await import("./whatsapp.mjs");
  const msg = buildPaymentWhatsAppMessage({ name: "Ana Paula Souza", amountText: "R$ 200,50", dates: ["2026-12-11", "2026-12-10", "2026-12-11"], appUrl: "https://x.test/" });
  assert.equal(msg, "Oi, Ana! Seu pagamento foi feito 💸\n\n💰 R$ 200,50\n📅 2 dias: 10/12, 11/12\n\nOs detalhes estão na aba Ganhos do app: https://x.test/\nObrigado pelo trabalho! 🍷");
  assert.match(buildPaymentWhatsAppMessage({ amountText: "R$ 10,00", dates: ["2026-12-10"] }), /^Oi! .*\n\n💰 R\$ 10,00\n📅 Dia 10\/12\n\n.*app\.\n/);
});
