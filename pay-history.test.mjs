import test from "node:test";
import assert from "node:assert/strict";
import { buildPayHistory, historyRange, saoPauloParts, paidAtMillis, adjustmentView } from "./pay-history.mjs";

const ts = (iso) => ({ toMillis: () => Date.parse(iso) });

test("dias pagos no mesmo 'Marcar pago' viram um pagamento só", () => {
  const at = ts("2026-12-12T06:40:00Z"); // 03:40 em São Paulo
  const h = buildPayHistory({ payments: [
    { employeeId: "a", employeeName: "Ana", status: "paid", date: "2026-12-10", totalAmount: 100, minutes: 300, hourAmount: 80, serviceAmount: 20, paidAt: at },
    { employeeId: "a", employeeName: "Ana", status: "paid", date: "2026-12-08", totalAmount: 50.1, minutes: 120, hourAmount: 40, serviceAmount: 10.1, paidAt: at },
    { employeeId: "b", employeeName: "Bia", status: "paid", date: "2026-12-10", totalAmount: 70, paidAt: at },
  ] });
  assert.equal(h.count, 2);
  assert.equal(h.total, 220.1);
  const ana = h.items.find((i) => i.employeeId === "a");
  assert.equal(ana.amount, 150.1);
  assert.equal(ana.minutes, 420);
  assert.deepEqual(ana.days.map((d) => d.date), ["2026-12-08", "2026-12-10"]);
  assert.equal(ana.paidDate, "2026-12-12");
  assert.equal(ana.paidTime, "03:40");
  assert.equal(h.byDate.length, 1);
  assert.equal(h.byDate[0].total, 220.1);
});

test("ignora dias desfeitos e sem data de pagamento, e filtra por pessoa", () => {
  const h = buildPayHistory({ employeeId: "a", payments: [
    { employeeId: "a", status: "pending", totalAmount: 99, paidAt: null },
    { employeeId: "a", status: "paid", totalAmount: 10, paidAt: null },
    { employeeId: "b", status: "paid", totalAmount: 10, paidAt: ts("2026-12-01T23:00:00Z") },
    { employeeId: "a", status: "paid", date: "2026-11-30", totalAmount: 30, paidAt: ts("2026-12-01T23:00:00Z") },
  ] });
  assert.equal(h.count, 1);
  assert.equal(h.total, 30);
});

test("bônus da meta aparece separado, mais recente primeiro, com nome do cadastro", () => {
  const h = buildPayHistory({ names: { a: "Ana Souza" },
    payments: [{ employeeId: "a", status: "paid", date: "2026-12-02", totalAmount: 80, paidAt: ts("2026-12-03T05:00:00Z") }],
    bonuses: [{ employeeId: "a", employeeName: "Ana", status: "paid", month: "2026-11", amount: 120, paidAt: ts("2026-12-05T15:00:00Z") }],
  });
  assert.equal(h.items[0].kind, "bonus");
  assert.deepEqual(h.items[0].months, ["2026-11"]);
  assert.equal(h.items[0].name, "Ana Souza");
  assert.equal(h.items[1].paidDate, "2026-12-03");
  assert.equal(h.items[1].paidTime, "02:00");
  assert.deepEqual(h.people, [{ employeeId: "a", name: "Ana Souza", total: 200, count: 2, hourAmount: 0, serviceAmount: 0, tipAmount: 0, deductionAmount: 0, bonusAmount: 120 }]);
});

test("pagamento depois da meia-noite conta no dia de São Paulo", () => {
  assert.deepEqual(saoPauloParts(Date.parse("2026-12-13T02:30:00Z")), { date: "2026-12-12", time: "23:30" });
  assert.equal(paidAtMillis({ seconds: 10 }), 10000);
  assert.equal(paidAtMillis(null), null);
});

test("períodos rápidos", () => {
  assert.deepEqual(historyRange("month", "2026-12-12"), { from: "2026-12-01", to: "2026-12-12" });
  assert.deepEqual(historyRange("last", "2026-12-12"), { from: "2026-11-01", to: "2026-11-30" });
  assert.deepEqual(historyRange("last", "2026-01-05"), { from: "2025-12-01", to: "2025-12-31" });
});

test("dois pagamentos separados no mesmo minuto continuam separados", () => {
  const h = buildPayHistory({ payments: [
    { employeeId: "a", status: "paid", date: "2026-12-08", totalAmount: 10, paidAt: ts("2026-12-12T06:40:05Z") },
    { employeeId: "a", status: "paid", date: "2026-12-09", totalAmount: 20, paidAt: ts("2026-12-12T06:40:40Z") },
  ] });
  assert.equal(h.count, 2);
  assert.equal(h.total, 30);
});

test("extrato consolidado: gorjeta e desconto somados por pessoa e no período", () => {
  const h = buildPayHistory({ payments: [
    { employeeId: "a", employeeName: "Ana", status: "paid", date: "2026-12-01", totalAmount: 105, hourAmount: 80, serviceAmount: 20, tipAmount: 15, deductionAmount: 10, paidAt: ts("2026-12-02T05:00:00Z") },
    { employeeId: "a", employeeName: "Ana", status: "paid", date: "2026-12-05", totalAmount: 92.5, hourAmount: 70, serviceAmount: 20, tipAmount: 10, deductionAmount: 7.5, paidAt: ts("2026-12-06T05:00:00Z") },
    { employeeId: "b", employeeName: "Bia", status: "paid", date: "2026-12-05", totalAmount: 50, hourAmount: 60, serviceAmount: 10, deductionAmount: 20, paidAt: ts("2026-12-06T05:00:00Z") },
  ], bonuses: [{ employeeId: "b", employeeName: "Bia", status: "paid", month: "2026-11", amount: 100, paidAt: ts("2026-12-06T05:00:00Z") }] });
  const ana = h.people.find((p) => p.employeeId === "a");
  assert.equal(ana.tipAmount, 25);
  assert.equal(ana.deductionAmount, 17.5);
  assert.equal(ana.hourAmount, 150);
  assert.equal(ana.serviceAmount, 40);
  assert.equal(ana.total, 197.5);
  const bia = h.people.find((p) => p.employeeId === "b");
  assert.equal(bia.tipAmount, 0);
  assert.equal(bia.deductionAmount, 20);
  assert.equal(bia.bonusAmount, 100);
  assert.deepEqual(h.totals, { hourAmount: 210, serviceAmount: 50, tipAmount: 25, deductionAmount: 37.5, bonusAmount: 100 });
  assert.equal(h.total, 347.5);
});

test("filtro só gorjetas / só descontos: total, por pessoa e dias", () => {
  const at1 = ts("2026-12-02T05:00:00Z"), at2 = ts("2026-12-06T05:00:00Z");
  const h = buildPayHistory({ payments: [
    { employeeId: "a", employeeName: "Ana", status: "paid", date: "2026-12-01", totalAmount: 105, tipAmount: 15, deductionAmount: 10, paidAt: at1 },
    { employeeId: "a", employeeName: "Ana", status: "paid", date: "2026-12-05", totalAmount: 90, tipAmount: 10, paidAt: at2 },
    { employeeId: "a", employeeName: "Ana", status: "paid", date: "2026-12-04", totalAmount: 80, paidAt: at2 },
    { employeeId: "b", employeeName: "Bia", status: "paid", date: "2026-12-05", totalAmount: 50, deductionAmount: 20, paidAt: at2 },
    { employeeId: "c", employeeName: "Caio", status: "paid", date: "2026-12-05", totalAmount: 70, paidAt: at2 },
  ], bonuses: [{ employeeId: "c", status: "paid", month: "2026-11", amount: 100, paidAt: at2 }] });
  const tips = adjustmentView(h, "tip");
  assert.equal(tips.total, 25);
  assert.equal(tips.days, 2);
  assert.deepEqual(tips.people, [{ employeeId: "a", name: "Ana", amount: 25, days: 2 }]);
  const later = tips.items.find((i) => i.paidDate === "2026-12-06");
  assert.deepEqual(later.days, [{ date: "2026-12-05", amount: 10 }]);
  const ded = adjustmentView(h, "deduction");
  assert.equal(ded.total, 30);
  assert.deepEqual(ded.people.map((p) => [p.name, p.amount]), [["Bia", 20], ["Ana", 10]]);
  assert.equal(ded.byDate.length, 2);
  assert.equal(adjustmentView(buildPayHistory({}), "tip").total, 0);
});
