import test from "node:test";
import assert from "node:assert/strict";
import { newPaymentNotices, rememberSeen, parseSeen, paymentNoticeLine, payNoticeStorageKey } from "./pay-notice.mjs";

const NOW = Date.parse("2026-12-13T05:00:00Z");
const at = (iso) => ({ toMillis: () => Date.parse(iso) });
const pay = (date, total, paidIso, extra = {}) => ({ employeeId: "e1", employeeName: "Ana", date, status: "paid", totalAmount: total, minutes: 300, paidAt: at(paidIso), ...extra });

test("one 'Marcar pago' becomes one notice with the total of its days", () => {
  const n = newPaymentNotices({ payments: [pay("2026-12-10", 120, "2026-12-13T03:10:00Z"), pay("2026-12-11", 80.5, "2026-12-13T03:10:00Z")], employeeId: "e1", nowMs: NOW });
  assert.equal(n.length, 1);
  assert.equal(n[0].amount, 200.5);
  assert.equal(paymentNoticeLine(n[0]), "Pago em 13/12 · 2 dias (10/12 e 11/12)");
});

test("separate payments are separate notices, oldest first", () => {
  const n = newPaymentNotices({ payments: [pay("2026-12-11", 80, "2026-12-12T03:00:00Z"), pay("2026-12-10", 100, "2026-12-11T03:00:00Z")], employeeId: "e1", nowMs: NOW });
  assert.deepEqual(n.map((x) => x.amount), [100, 80]);
});

test("seen payments, old payments, pending days and other people are ignored", () => {
  const first = newPaymentNotices({ payments: [pay("2026-12-10", 100, "2026-12-12T03:00:00Z")], employeeId: "e1", nowMs: NOW });
  const seen = rememberSeen([], first.map((x) => x.key));
  const n = newPaymentNotices({
    payments: [
      pay("2026-12-10", 100, "2026-12-12T03:00:00Z"),
      pay("2026-11-20", 90, "2026-11-21T03:00:00Z"),
      { ...pay("2026-12-11", 50, "2026-12-12T03:00:00Z"), status: "pending" },
      { ...pay("2026-12-11", 70, "2026-12-12T04:00:00Z"), employeeId: "e2" },
    ], employeeId: "e1", seen, nowMs: NOW,
  });
  assert.equal(n.length, 0);
});

test("undo and pay again warns again (new paidAt)", () => {
  const seen = rememberSeen([], newPaymentNotices({ payments: [pay("2026-12-10", 100, "2026-12-12T03:00:00Z")], employeeId: "e1", nowMs: NOW }).map((x) => x.key));
  const n = newPaymentNotices({ payments: [pay("2026-12-10", 110, "2026-12-13T02:00:00Z")], employeeId: "e1", seen, nowMs: NOW });
  assert.equal(n.length, 1);
  assert.equal(n[0].amount, 110);
});

test("zero or negative payments do not warn", () => {
  assert.equal(newPaymentNotices({ payments: [pay("2026-12-10", 0, "2026-12-12T03:00:00Z")], employeeId: "e1", nowMs: NOW }).length, 0);
});

test("goal bonus paid shows its own line", () => {
  const n = newPaymentNotices({ bonuses: [{ employeeId: "e1", month: "2026-11", status: "paid", amount: 150, paidAt: at("2026-12-05T15:00:00Z") }], employeeId: "e1", nowMs: NOW });
  assert.equal(n.length, 1);
  assert.equal(paymentNoticeLine(n[0]), "Pago em 05/12 · Bônus da meta de novembro");
});

test("many days are counted without listing them all", () => {
  const days = ["01", "02", "03", "04", "05"].map((d) => pay("2026-12-" + d, 10, "2026-12-12T03:00:00Z"));
  assert.equal(paymentNoticeLine(newPaymentNotices({ payments: days, employeeId: "e1", nowMs: NOW })[0]), "Pago em 12/12 · 5 dias");
});

test("storage helpers are safe and bounded", () => {
  assert.deepEqual(parseSeen("oops"), []);
  assert.deepEqual(parseSeen('{"a":1}'), []);
  assert.equal(rememberSeen(["a"], Array.from({ length: 200 }, (_, i) => "k" + i)).length, 100);
  assert.equal(payNoticeStorageKey("e1"), "rhCittaPaidSeen:e1");
});
