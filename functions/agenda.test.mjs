import test from "node:test";
import assert from "node:assert/strict";
import { eventIdFor, buildEvent, addHours, isSiteReservation, becameCancelled, becameConfirmed, eventSummary } from "./agenda.mjs";
import { parseReservationGuests } from "../reservas-parse.mjs";

const data = { source: "site", date: "2026-12-19", time: "20:00", name: "Maria (Silva)", phone: "19988887777", people: 4, note: "Aniversário (Ana)", status: "pending" };

test("id do evento só tem caracteres aceitos pela agenda e é sempre o mesmo", () => {
  const id = eventIdFor("AbC123xyz_Z");
  assert.match(id, /^[a-v0-9]{5,1024}$/);
  assert.equal(id, eventIdFor("AbC123xyz_Z"));
  assert.notEqual(id, eventIdFor("AbC123xyz_Y"));
});

test("evento: título, horário de 2h e marca da reserva", () => {
  const ev = buildEvent("r1", data);
  assert.equal(ev.summary, "Reserva (a confirmar) 20:00 - Maria Silva - 4 pessoas");
  assert.equal(eventSummary({ ...data, status: "confirmed" }), "Reserva 20:00 - Maria Silva - 4 pessoas");
  assert.equal(ev.start.dateTime, "2026-12-19T20:00:00");
  assert.equal(ev.end.dateTime, "2026-12-19T22:00:00");
  assert.equal(ev.start.timeZone, "America/Sao_Paulo");
  assert.equal(ev.extendedProperties.private.rhCittaReservationId, "r1");
  assert.ok(ev.description.includes("(19) 98888-7777"));
});

test("a tela Reservas lê nome e quantidade da descrição", () => {
  const guests = parseReservationGuests(buildEvent("r1", data).description);
  assert.equal(guests[0].name, "Maria Silva");
  assert.equal(guests[0].people, 4);
  assert.match(guests[0].note, /20:00 · WhatsApp/);
});

test("horário perto da meia-noite vira o dia", () => {
  assert.equal(addHours("2026-12-31", "23:00", 2), "2027-01-01T01:00:00");
});

test("só reservas do site e válidas", () => {
  assert.equal(isSiteReservation(data), true);
  assert.equal(isSiteReservation({ ...data, source: undefined }), false);
  assert.equal(isSiteReservation({ ...data, time: "25:00" }), false);
  assert.equal(isSiteReservation(null), false);
});

test("cancelamento detectado só na mudança para cancelled", () => {
  assert.equal(becameCancelled(data, { ...data, status: "cancelled" }), true);
  assert.equal(becameCancelled({ ...data, status: "cancelled" }, { ...data, status: "cancelled" }), false);
  assert.equal(becameCancelled({ ...data, source: "google" }, { ...data, source: "google", status: "cancelled" }), false);
});

test("confirmação detectada só na mudança para confirmed", () => {
  assert.equal(becameConfirmed(data, { ...data, status: "confirmed" }), true);
  assert.equal(becameConfirmed({ ...data, status: "confirmed" }, { ...data, status: "confirmed" }), false);
  assert.equal(becameConfirmed({ ...data, source: "google" }, { ...data, source: "google", status: "confirmed" }), false);
});
