import test from "node:test";
import assert from "node:assert/strict";
import { eventIdFor, buildEvent, buildManualEvent, addHours, isSiteReservation, isRhManualReservation, isSiteEvent, reservationChanged, syncRetryRequested, isValidCalendarDate, becameCancelled, becameConfirmed, eventSummary, calendarCountsByDate, addRhManualReservations } from "./agenda.mjs";
import { parseReservationGuests } from "./reservas-parse.mjs";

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
  const accessible = buildEvent("r2", { ...data, accessibilityNeeded: true, accessibilityNotes: "Cadeira de rodas" });
  assert.match(accessible.description, /ACESSIBILIDADE.*Cadeira de rodas/);
});

test("mesa é incluída no evento e sua alteração solicita sincronização", () => {
  const withTable = buildEvent("r-mesa", { ...data, tableNumber: "4" });
  assert.match(withTable.description, /Mesa 4/);
  assert.equal(reservationChanged(data, { ...data, tableNumber: "4" }), true);
  const manual = buildManualEvent("r-manual", { ...data, source: "rh_manual", phone: "", tableNumber: "varanda" });
  assert.match(manual.description, /Mesa varanda/);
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

import { isCalendarReservation, peopleInEvent, eventDays, countChanges } from "./agenda.mjs";
test("lotação: conta reservas da agenda, sem as do site nem canceladas", () => {
  const events = [
    { summary: "Reservas", description: "CAROL - 16 PESSOAS (PARTE SUPERIOR)<br>Sueli - 6 pessoas", start: { date: "2026-12-19" }, end: { date: "2026-12-20" } },
    { summary: "Reserva Ana 4 pessoas", start: { dateTime: "2026-12-19T20:00:00-03:00" } },
    { summary: "Reserva (a confirmar) 20:00 - Maria - 4 pessoas", start: { dateTime: "2026-12-19T20:00:00-03:00" }, extendedProperties: { private: { rhCittaReservationId: "x" } } },
    { summary: "Reserva Zé 10 pessoas", status: "cancelled", start: { dateTime: "2026-12-19T20:00:00-03:00" } },
    { summary: "Dentista", description: "2 pessoas", start: { dateTime: "2026-12-19T15:00:00-03:00" } },
    { summary: "Reserva sem quantidade", start: { dateTime: "2026-12-20T01:30:00-03:00" } },
    { summary: "Reserva 2 pessoas", start: { dateTime: "2027-03-01T20:00:00-03:00" } }
  ];
  assert.equal(isCalendarReservation(events[2]), false);
  assert.equal(isCalendarReservation(events[3]), false);
  assert.equal(peopleInEvent(events[0]), 22);
  assert.deepEqual(eventDays({ start: { dateTime: "2026-12-20T01:30:00Z" } }), ["2026-12-19"]);
  assert.deepEqual(eventDays({ start: { date: "2026-12-19" }, end: { date: "2026-12-21" } }), ["2026-12-19", "2026-12-20"]);
  assert.deepEqual(calendarCountsByDate(events, "2026-12-14", "2027-02-12"), {
    "2026-12-19": { people: 26, reservations: 2 },
    "2026-12-20": { people: 0, reservations: 1 }
  });
});
test("lotação: só grava o que mudou e zera data que perdeu reservas", () => {
  const counts = { "2026-12-19": { people: 26, reservations: 2 }, "2026-12-20": { people: 4, reservations: 1 } };
  const existing = { "2026-12-19": { people: 26, reservations: 2 }, "2026-12-20": { people: 2, reservations: 1 }, "2026-12-27": { people: 8, reservations: 1 }, "2026-12-28": { people: 0, reservations: 0 } };
  assert.deepEqual(countChanges(counts, existing), [
    { date: "2026-12-20", people: 4, reservations: 1 },
    { date: "2026-12-27", people: 0, reservations: 0 }
  ]);
});


const manual = { source:"rh_manual", date:"2026-12-20", time:"19:30", name:"João Silva", phone:"19999998888", people:12, note:"Aniversário", status:"confirmed" };
test("reserva manual do RH gera evento confirmado com ID determinístico", () => {
  assert.equal(isRhManualReservation(manual), true);
  const event = buildManualEvent("rh1", manual);
  assert.equal(event.id, eventIdFor("rh1"));
  assert.equal(event.summary, "Reserva 19:30 - João Silva - 12 pessoas");
  assert.equal(event.start.dateTime, "2026-12-20T19:30:00");
  assert.equal(event.extendedProperties.private.rhCittaSource, "rh_manual");
  assert.match(event.description, /Cadastrada manualmente pelo RH Città/);
  const accessible = buildManualEvent("rh2", { ...manual, accessibilityNeeded: true, accessibilityNotes: "Espaço livre" });
  assert.match(accessible.description, /ACESSIBILIDADE.*Espaço livre/);
});
test("reserva manual sem horário é válida e vira evento de dia inteiro", () => {
  const withoutTime = { ...manual, time: "" };
  assert.equal(isRhManualReservation(withoutTime), true);
  const event = buildManualEvent("rh-sem-horario", withoutTime);
  assert.equal(event.summary, "Reserva João Silva - 12 pessoas");
  assert.deepEqual(event.start, { date: "2026-12-20" });
  assert.deepEqual(event.end, { date: "2026-12-21" });
  assert.equal("dateTime" in event.start, false);
});
test("reserva manual rejeita horário inválido quando informado", () => {
  assert.equal(isRhManualReservation({ ...manual, time: "25:00" }), false);
});

test("reservas manuais do RH entram na lotação, mas reservas do site não duplicam", () => {
  const site = buildEvent("site1", data);
  const rh = buildManualEvent("rh1", manual);
  assert.equal(isSiteEvent(site), true);
  assert.equal(isSiteEvent(rh), false);
  assert.deepEqual(calendarCountsByDate([site, rh], "2026-12-19", "2026-12-20"), {
    "2026-12-20": { people: 12, reservations: 1 }
  });
});
test("alteração de reserva manual aciona sincronização", () => {
  assert.equal(reservationChanged(manual, { ...manual, people: 14 }), true);
  assert.equal(reservationChanged(manual, { ...manual, calendarSyncStatus:"synced" }), false);
  assert.equal(reservationChanged(manual, { ...manual, accessibilityNeeded:true }), true);
});

test("data manual rejeita datas inexistentes", () => {
  assert.equal(isValidCalendarDate("2026-12-15"), true);
  assert.equal(isValidCalendarDate("2026-02-31"), false);
  assert.equal(isValidCalendarDate("2026-13-01"), false);
  assert.equal(isValidCalendarDate("2026-2-01"), false);
});

test("lotação: evento RESERVAS conta só o que a equipe digitou, não as linhas do RH", () => {
  const lines = { siteA: "Maria - 10 pessoas (19:00 · WhatsApp 19999990000)", manB: "João - 6 pessoas" };
  const event = (description) => ({ summary: "RESERVAS", start: { date: "2027-01-20" }, end: { date: "2027-01-21" }, description,
    extendedProperties: { private: { rhCittaReservationLines: JSON.stringify(lines) } } });
  const mixed = event("Paulo - 12 pessoas\nThaina - 8 pessoas\n" + lines.siteA + "\n" + lines.manB);
  assert.deepEqual(calendarCountsByDate([mixed], "2027-01-20", "2027-01-20"), { "2027-01-20": { people: 20, reservations: 1 } });
  // Só linhas do RH: não conta nada (as reservas já estão no Firestore/contador do site).
  assert.deepEqual(calendarCountsByDate([event(lines.siteA + "\n" + lines.manB)], "2027-01-20", "2027-01-20"), {});
  // "Total RH: N pessoas" digitado vale sobre a soma (antes somava as duas coisas).
  const total = event("Paulo - 12 pessoas\nThaina - 8 pessoas\n\nTotal RH: 25 pessoas\n" + lines.manB);
  assert.equal(calendarCountsByDate([total], "2027-01-20", "2027-01-20")["2027-01-20"].people, 25);
});

test("lotação: reservas manuais do RH entram pelo Firestore (site fica no contador próprio)", () => {
  const fromCalendar = { "2027-01-20": { people: 20, reservations: 1 } };
  const docs = [
    { source: "rh_manual", status: "confirmed", date: "2027-01-20", people: 6 },
    { source: "rh_manual", status: "cancelled", date: "2027-01-20", people: 9 },
    { source: "site", status: "confirmed", date: "2027-01-20", people: 10 },
    { source: "rh_manual", date: "2027-01-21", people: 4 },
    { source: "rh_manual", date: "2027-03-01", people: 5 }
  ];
  assert.deepEqual(addRhManualReservations(fromCalendar, docs, "2027-01-20", "2027-01-31"), {
    "2027-01-20": { people: 26, reservations: 2 },
    "2027-01-21": { people: 4, reservations: 1 }
  });
  assert.deepEqual(fromCalendar, { "2027-01-20": { people: 20, reservations: 1 } });
});

import { importedReservationFields, isImportableEvent, vanishedImportedIds, eventDateSP } from "./agenda.mjs";

const daily = (over = {}) => ({ id: "evt1", summary: "RESERVAS", status: "confirmed", updated: "2026-12-19T13:00:00Z",
  start: { date: "2027-01-03" }, end: { date: "2027-01-04" }, description: "JOÃO - 10 pessoas\nAna - 4 pessoas", ...over });

test("importar automático: grava só a parte digitada e pula evento sem mudança", () => {
  const fields = importedReservationFields(daily(), null);
  assert.equal(fields.date, "2027-01-03");
  assert.equal(fields.people, 14);
  assert.equal(fields.status, "pending");
  assert.equal(fields.sourceUpdatedAt, "2026-12-19T13:00:00Z");
  assert.equal(importedReservationFields(daily(), { ...fields }), null);
  const withRh = daily({ updated: "2026-12-19T14:00:00Z", description: "Ana - 4 pessoas\nMaria - 10 pessoas",
    extendedProperties: { private: { rhCittaReservationLines: JSON.stringify({ s1: "Maria - 10 pessoas" }) } } });
  assert.equal(importedReservationFields(withRh, fields).description, "Ana - 4 pessoas");
  assert.equal(importedReservationFields(withRh, fields).people, 4);
});

test("importar automático: mantém quantidade corrigida, mesa e oculta só volta se o evento mudou", () => {
  const prev = { sourceUpdatedAt: "2026-12-19T13:00:00Z", peopleOverride: true, people: 30, status: "cancelled", actualPeople: 12 };
  assert.equal(importedReservationFields(daily(), prev), null);
  const changed = importedReservationFields(daily({ updated: "2026-12-19T15:00:00Z" }), prev);
  assert.equal(changed.people, 30);
  assert.equal(changed.status, "pending");
  assert.equal(changed.actualPeople, 12);
  assert.equal("guestTables" in changed, false);
});

test("importar automático: só eventos de reserva digitados (nunca os criados pelo RH)", () => {
  assert.equal(isImportableEvent(daily()), true);
  assert.equal(isImportableEvent(daily({ summary: "Aniversário", description: "bolo" })), false);
  assert.equal(isImportableEvent(daily({ extendedProperties: { private: { rhCittaReservationId: "r1" } } })), false);
  assert.equal(isImportableEvent(daily({ status: "cancelled" })), false);
  assert.equal(eventDateSP({ start: { dateTime: "2027-01-03T23:30:00-03:00" } }), "2027-01-03");
});

test("importar automático: importada cujo evento sumiu da agenda é cancelada; site/manual nunca", () => {
  const existing = [
    { id: "evt1", googleEventId: "evt1", status: "pending" },
    { id: "evtGone", googleEventId: "evtGone", status: "pending" },
    { id: "evtOld", googleEventId: "evtOld", status: "cancelled" },
    { id: "site1", source: "site", googleEventId: "evtX", status: "confirmed" },
    { id: "man1", source: "rh_manual", googleEventId: "evtX", status: "confirmed" }
  ];
  assert.deepEqual(vanishedImportedIds(existing, [daily()]), ["evtGone"]);
});

// Sem horário marcado (20/12/2026): pedido novo do site vem sem `time` e continua indo para a agenda.
test("pedido do site sem horário continua sincronizado com o evento RESERVAS", () => {
  const { time, ...noTime } = data;
  assert.equal(isSiteReservation(noTime), true);
  assert.equal(isSiteReservation({ ...noTime, time: "" }), true);
  assert.equal(isSiteReservation({ ...noTime, time: "25:00" }), false);
  assert.equal(eventSummary(noTime), "Reserva (a confirmar) Maria Silva - 4 pessoas");
  const ev = buildEvent("abc", noTime);
  assert.deepEqual(ev.start, { date: "2026-12-19" });
  assert.deepEqual(ev.end, { date: "2026-12-20" });
  assert.ok(!ev.description.includes("undefined"));
  assert.equal(reservationChanged(noTime, { ...noTime, status: "cancelled" }), true);
  assert.equal(becameCancelled(noTime, { ...noTime, status: "cancelled" }), true);
});

import { dailyReservationsEventId, buildDailyReservationsEvent } from "./agenda.mjs";
test("evento diário RESERVAS criado pela função: dia inteiro, ID fixo por data", () => {
  assert.equal(dailyReservationsEventId("2026-12-20"), "rhcittareservas20261220");
  assert.match(dailyReservationsEventId("2026-12-20"), /^[a-v0-9]{5,1024}$/, "ID aceito pelo Google (base32hex)");
  const ev = buildDailyReservationsEvent("2026-12-31");
  assert.equal(ev.summary, "RESERVAS");
  assert.deepEqual(ev.start, { date: "2026-12-31" });
  assert.deepEqual(ev.end, { date: "2027-01-01" });
  assert.equal(ev.id, "rhcittareservas20261231");
});

import { pickDailyReservationsEvent } from "./agenda.mjs";
test("RESERVAS duplicado no dia: usa sempre o da equipe, nunca o criado pela função", () => {
  const equipe = { id: "2j835m7egjq5mc7m6ukoulr261", summary: "RESERVAS", status: "confirmed" };
  const funcao = { id: "rhcittareservas20261221", summary: "RESERVAS", status: "confirmed" };
  const show = { id: "x1", summary: "Música ao vivo", status: "confirmed" };
  assert.equal(pickDailyReservationsEvent([funcao, show, equipe], "2026-12-21"), equipe);
  assert.equal(pickDailyReservationsEvent([equipe, funcao], "2026-12-21"), equipe);
  assert.equal(pickDailyReservationsEvent([show, funcao], "2026-12-21"), funcao);
  assert.equal(pickDailyReservationsEvent([{ ...equipe, status: "cancelled" }, funcao], "2026-12-21"), funcao);
  assert.equal(pickDailyReservationsEvent([{ id: "y", summary: " reservas ", status: "confirmed" }], "2026-12-21").id, "y");
  assert.equal(pickDailyReservationsEvent([show], "2026-12-21"), null);
  const singular = { id: "abc", summary: "Reserva", status: "confirmed" };
  assert.equal(pickDailyReservationsEvent([funcao, singular], "2026-12-21"), singular);
  assert.equal(pickDailyReservationsEvent([{ id: "z", summary: "Reserva Maria", status: "confirmed" }], "2026-12-21"), null);
});

test("importar automático: evento igual, mas lido em dobro antes, é corrigido uma vez", () => {
  const event = daily({ description: "Marcos - 10 pessoas\nAna - 3 pessoas · WhatsApp 19900000001",
    extendedProperties: { private: { rhCittaReservationLines: JSON.stringify({ s1: "Ana - 3 pessoas (WhatsApp 19900000001)" }) } } });
  const wrong = { ...importedReservationFields(event, null), description: event.description, people: 13, peopleParsed: 13 };
  const fixed = importedReservationFields(event, wrong);
  assert.equal(fixed.description, "Marcos - 10 pessoas");
  assert.equal(fixed.people, 10);
  assert.equal(importedReservationFields(event, fixed), null);
  assert.equal(importedReservationFields(event, { ...wrong, status: "cancelled" }), null);
});

test("Tentar sincronizar vale uma vez: o mesmo horário lido de novo não é outro pedido", () => {
  const at = ms => ({ toMillis: () => ms });
  assert.equal(syncRetryRequested({}, { calendarRetryAt: at(1) }), true);
  assert.equal(syncRetryRequested({ calendarRetryAt: at(1) }, { calendarRetryAt: at(2) }), true);
  assert.equal(syncRetryRequested({ calendarRetryAt: at(1) }, { calendarRetryAt: at(1) }), false);
  assert.equal(syncRetryRequested({ calendarRetryAt: at(1) }, {}), false);
  assert.equal(syncRetryRequested({}, {}), false);
});
