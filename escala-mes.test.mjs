import test from "node:test";
import assert from "node:assert/strict";
import { weekdayOf, monthOptions, monthDays, datesForWeekdays, fullWeekdays, planMonthShifts, shortDate, unavailableConflictWarning } from "./escala-mes.mjs";

test("weekday of a date key", () => {
  assert.equal(weekdayOf("2026-12-03"), 4); // quinta
  assert.equal(weekdayOf("2026-12-06"), 0); // domingo
});

test("month options roll into next year", () => {
  assert.deepEqual(monthOptions("2026-12-11"), [
    { key: "2026-12", label: "Dezembro" },
    { key: "2027-01", label: "Janeiro 2027" },
    { key: "2027-02", label: "Fevereiro 2027" },
  ]);
});

test("month days handle February and 31-day months", () => {
  assert.equal(monthDays("2027-02").length, 28);
  assert.equal(monthDays("2028-02").length, 29);
  assert.equal(monthDays("2026-12").at(-1), "2026-12-31");
});

test("all Thursdays of December 2026, skipping past days", () => {
  assert.deepEqual(datesForWeekdays("2026-12", [4]), ["2026-12-03", "2026-12-10", "2026-12-17", "2026-12-24", "2026-12-31"]);
  assert.deepEqual(datesForWeekdays("2026-12", [4], "2026-12-11"), ["2026-12-17", "2026-12-24", "2026-12-31"]);
  assert.deepEqual(datesForWeekdays("2026-12", [5, 6], "2026-12-25"), ["2026-12-25", "2026-12-26"]);
});

test("weekday shortcut is marked only when all its future days are chosen", () => {
  const thursdays = datesForWeekdays("2026-12", [4], "2026-12-11");
  assert.deepEqual(fullWeekdays("2026-12", thursdays, "2026-12-11"), [4]);
  assert.deepEqual(fullWeekdays("2026-12", thursdays.slice(1), "2026-12-11"), []);
});

test("plan skips people who can't or are already scheduled", () => {
  const plan = planMonthShifts({
    employeeIds: ["julia", "ana"],
    dates: ["2026-12-24", "2026-12-17", "2026-12-17"],
    busy: d => new Set(d === "2026-12-17" ? ["ana"] : []),
    off: d => new Set(d === "2026-12-24" ? ["julia"] : []),
  });
  assert.deepEqual(plan.create, [{ uid: "julia", date: "2026-12-17" }, { uid: "ana", date: "2026-12-24" }]);
  assert.deepEqual(plan.skipped, [{ uid: "julia", date: "2026-12-24", reason: "não pode" }, { uid: "ana", date: "2026-12-17", reason: "já escalado" }]);
});

test("short date", () => { assert.equal(shortDate("2026-12-03"), "03/12"); });

test("splitShiftsByDay hides past days only", async () => {
  const { splitShiftsByDay } = await import("./escala-mes.mjs");
  const rows = [{ date: "2026-12-08" }, { date: "2026-12-10" }, { date: "2026-12-11" }, { date: "2026-12-19" }, {}];
  const { upcoming, past } = splitShiftsByDay(rows, "2026-12-10");
  assert.deepEqual(past.map(s => s.date), ["2026-12-08"]);
  assert.deepEqual(upcoming.map(s => s.date), ["2026-12-10", "2026-12-11", "2026-12-19", undefined]);
});

test("shiftDaySummary counts answers and keeps cancelled apart", async () => {
  const { shiftDaySummary } = await import("./escala-mes.mjs");
  assert.equal(shiftDaySummary([{ responseStatus: "confirmed" }, { responseStatus: "confirmed" }, {}, { responseStatus: "declined" }, { status: "cancelled", responseStatus: "pending" }]),
    "2 confirmados • 1 pendente • 1 recusado • 1 cancelada");
  assert.equal(shiftDaySummary([]), "");
});

test("month notice groups upcoming shifts per person, skipping cancelled/declined/past", async () => {
  const { noticeMonths, monthNoticePeople } = await import("./escala-mes.mjs");
  const rows = [
    { id: "a", uid: "julia", date: "2026-12-24", start: "18:00", end: "02:00" },
    { id: "b", uid: "julia", date: "2026-12-17", start: "18:00", end: "02:00" },
    { id: "c", uid: "julia", date: "2026-12-05" },
    { id: "d", uid: "ana", date: "2026-12-18", status: "cancelled" },
    { id: "e", uid: "ana", date: "2026-12-19", responseStatus: "declined" },
    { id: "f", uid: "ana", date: "2027-01-02" },
  ];
  assert.deepEqual(noticeMonths(rows, "2026-12-11"), ["2026-12", "2027-01"]);
  const dec = monthNoticePeople(rows, "2026-12", "2026-12-11");
  assert.equal(dec.length, 1);
  assert.deepEqual(dec[0].shifts.map(s => s.id), ["b", "a"]);
  const edited = monthNoticePeople(rows.map(s => s.id === "a" ? { ...s, start: "19:00" } : s), "2026-12", "2026-12-11");
  assert.notEqual(edited[0].signature, dec[0].signature);
});

import { shiftResponseView } from "./escala-mes.mjs";
test("shiftResponseView: pendente mostra Vou e Não vou", () => {
  const v = shiftResponseView(undefined);
  assert.equal(v.answered, false);
  assert.deepEqual(v.actions.map(a => a.response), ["confirmed", "declined"]);
});
test("shiftResponseView: respondido mostra só status e a resposta oposta", () => {
  const c = shiftResponseView("confirmed");
  assert.equal(c.answered, true);
  assert.equal(c.label, "Presença confirmada");
  assert.deepEqual(c.actions.map(a => a.response), ["declined"]);
  const d = shiftResponseView("declined");
  assert.equal(d.label, "Não poderá comparecer");
  assert.deepEqual(d.actions.map(a => a.response), ["confirmed"]);
});

import { buildShiftCalendar, addMonths } from "./escala-mes.mjs";
test("addMonths vira o ano", () => {
  assert.equal(addMonths("2026-12", 1), "2027-01");
  assert.equal(addMonths("2027-01", -1), "2026-12");
});
test("buildShiftCalendar marca os dias e alinha o dia 1 na semana", () => {
  const cal = buildShiftCalendar([
    { date: "2026-12-11", responseStatus: "confirmed" },
    { date: "2026-12-13", responseStatus: "confirmed" },
    { date: "2026-12-14", responseStatus: "declined" },
    { date: "2026-12-16" },
    { date: "2026-12-16", responseStatus: "confirmed" },
    { date: "2026-12-20", status: "cancelled" },
    { date: "2027-01-02" }
  ], "2026-12", "2026-12-12");
  assert.equal(cal.label, "Dezembro 2026");
  assert.equal(cal.cells.length % 7, 0);
  assert.equal(cal.cells[0], null); // 1/12/2026 é terça
  assert.equal(cal.cells[2].day, 1);
  const byDate = Object.fromEntries(cal.cells.filter(Boolean).map(c => [c.date, c]));
  assert.equal(byDate["2026-12-11"].status, "past");
  assert.equal(byDate["2026-12-12"].isToday, true);
  assert.equal(byDate["2026-12-13"].status, "confirmed");
  assert.equal(byDate["2026-12-14"].status, "declined");
  assert.equal(byDate["2026-12-16"].status, "pending");
  assert.equal(byDate["2026-12-20"].status, "");
  assert.equal(cal.count, 2);
});
test("shiftResponseView: escala fixa já confirmada oferece só 'Não vou poder ir'", () => {
  const v = shiftResponseView("confirmed", true);
  assert.equal(v.fixed, true);
  assert.equal(v.changeLabel, "Não vou poder ir");
  assert.deepEqual(v.actions.map(a => a.response), ["declined"]);
  assert.equal(shiftResponseView("declined", true).changeLabel, "Mudar resposta");
});

test("pending shift prompt lists only future unanswered shifts, sorted", async () => {
  const { pendingShiftPrompt } = await import("./escala-mes.mjs");
  const p = pendingShiftPrompt([
    { id: "c", date: "2026-12-18", responseStatus: "pending" },
    { id: "a", date: "2026-12-16" },
    { id: "ok", date: "2026-12-17", responseStatus: "confirmed" },
    { id: "no", date: "2026-12-19", responseStatus: "declined" },
    { id: "x", date: "2026-12-20", status: "cancelled" },
    { id: "old", date: "2026-12-10", responseStatus: "pending" },
  ], "2026-12-14");
  assert.equal(p.count, 2);
  assert.deepEqual(p.ids, ["a", "c"]);
  assert.deepEqual(p.days, ["Qua 16/12", "Sex 18/12"]);
  assert.equal(pendingShiftPrompt([], "2026-12-14").count, 0);
});

test("absence notice kind: only real availability changes", async () => {
  const { absenceNoticeKind } = await import("./escala-mes.mjs");
  assert.equal(absenceNoticeKind("pending", "declined"), "declined");
  assert.equal(absenceNoticeKind("confirmed", "declined"), "declined");
  assert.equal(absenceNoticeKind("declined", "confirmed"), "undeclined");
  assert.equal(absenceNoticeKind("pending", "confirmed"), null);
  assert.equal(absenceNoticeKind("declined", "declined"), null);
});

test("absence notice view: text per kind, newest first, seen hidden", async () => {
  const { absenceNoticeView } = await import("./escala-mes.mjs");
  const ts = ms => ({ toMillis: () => ms });
  const v = absenceNoticeView([
    { id: "a", uid: "b", kind: "declined", date: "2026-12-16", createdAt: ts(1) },
    { id: "b", uid: "b", kind: "off_added", date: "2026-12-18", reason: "médico", createdAt: ts(3) },
    { id: "c", uid: "k", kind: "off_removed", date: "2026-12-12", createdAt: ts(2) },
    { id: "d", uid: "k", kind: "undeclined", date: "2026-12-17", createdAt: ts(4) },
    { id: "e", uid: "k", kind: "declined", date: "2026-12-17", createdAt: ts(5), seen: true },
    { id: "f", uid: "k", kind: "hack", date: "2026-12-17", createdAt: ts(6) },
  ], { b: "Bruno Silva", k: "Keyse" }, "2026-12-14");
  assert.deepEqual(v.map(x => x.text), ["Keyse agora pode vir quinta, 17/12", "Bruno não pode vir sexta, 18/12", "Keyse agora pode vir sábado, 12/12", "Bruno não pode vir quarta, 16/12"]);
  assert.equal(v[1].reason, "médico"); assert.equal(v[1].bad, true); assert.equal(v[0].bad, false);
  assert.equal(v[2].past, true);
  assert.equal(v[3].how, "Marcou Não vou na escala"); assert.equal(v[1].how, "Marcou no app que não pode trabalhar");
});

test("aviso ao marcar não posso em dia já escalado", () => {
  const shifts = [
    { date: "2026-12-21", status: "scheduled", responseStatus: "confirmed" },
    { date: "2026-12-22", status: "cancelled", responseStatus: "confirmed" },
    { date: "2026-12-23", status: "scheduled", responseStatus: "declined" },
    { date: "2026-12-24", status: "scheduled", responseStatus: "pending" },
  ];
  assert.match(unavailableConflictWarning(shifts, "2026-12-21"), /já confirmou a escala de seg, 21\/12/);
  assert.equal(unavailableConflictWarning(shifts, "2026-12-22"), "");
  assert.equal(unavailableConflictWarning(shifts, "2026-12-23"), "");
  assert.match(unavailableConflictWarning(shifts, "2026-12-24"), /está escalado\(a\) em qui, 24\/12/);
  assert.equal(unavailableConflictWarning(shifts, "2026-12-26"), "");
  assert.equal(unavailableConflictWarning(undefined, "2026-12-21"), "");
});

test("unavailableByDate agrupa por dia, em ordem, e ignora cancelados", async () => {
  const { unavailableByDate } = await import("./escala-mes.mjs");
  const map = unavailableByDate([
    { id: "1", uid: "b", date: "2026-12-27", reason: " médico " },
    { id: "2", uid: "a", date: "2026-12-27" },
    { id: "3", uid: "c", date: "2026-12-24", status: "cancelled" },
    { id: "4", uid: "c", date: "2026-12-23" },
    { id: "5", uid: "x" },
  ], { a: "Ana", b: "Bruno" });
  assert.deepEqual([...map.keys()], ["2026-12-23", "2026-12-27"]);
  assert.deepEqual(map.get("2026-12-27").map((p) => p.name), ["Ana", "Bruno"]);
  assert.equal(map.get("2026-12-27")[1].reason, "médico");
  assert.equal(map.get("2026-12-23")[0].name, "Freelancer");
});

test("não posso em dia escalado: escalas que viram Não vou", async () => {
  const { shiftsToDeclineOn } = await import("./escala-mes.mjs");
  const shifts = [
    { id: "a", date: "2026-12-21", status: "scheduled", responseStatus: "confirmed" },
    { id: "b", date: "2026-12-21", status: "cancelled", responseStatus: "confirmed" },
    { id: "c", date: "2026-12-21", status: "scheduled", responseStatus: "declined" },
    { id: "d", date: "2026-12-21", status: "scheduled" },
    { id: "e", date: "2026-12-22", status: "scheduled", responseStatus: "confirmed" },
  ];
  assert.deepEqual(shiftsToDeclineOn(shifts, "2026-12-21").map(s => s.id), ["a", "d"]);
  assert.deepEqual(shiftsToDeclineOn(shifts, "2026-12-26"), []);
  assert.deepEqual(shiftsToDeclineOn(null, "2026-12-21"), []);
});

test("planMonthShifts: dia sem expediente fica de fora para todos", () => {
  const plan = planMonthShifts({ employeeIds: ["a", "b"], dates: ["2026-12-17", "2026-12-24"], closed: date => date === "2026-12-24" });
  assert.deepEqual(plan.create.map(x => x.uid + x.date), ["a2026-12-17", "b2026-12-17"]);
  assert.deepEqual(plan.skipped.map(x => x.uid + " " + x.reason), ["a sem expediente", "b sem expediente"]);
});

test("escala sem resposta: dia sem expediente não cobra Vou nem Não vou", async () => {
  const { pendingShiftPrompt } = await import("./escala-mes.mjs");
  const p = pendingShiftPrompt([{ id: "a", date: "2026-12-23" }, { id: "b", date: "2026-12-24" }], "2026-12-22", (date) => date === "2026-12-24");
  assert.deepEqual(p.ids, ["a"]);
});
