import test from "node:test";
import assert from "node:assert/strict";
import { buildPayDays, buildPayPeople, normalizeAdjustment, parseMoneyInput } from "./payroll.mjs";
import { buildDashboard } from "./dashboard.mjs";

const employees = [{ id: "g", fullName: "Giulia", hourlyRateHistory: [{ effectiveFrom: "2026-12-01", hourlyRate: 15 }] }];
const night = { date: "2026-12-05", participants: [{ uid: "g", amount: 12 }] };

test("gorjeta soma e desconto subtrai do valor do dia", () => {
  const [p] = buildPayDays({
    employees, nights: [night],
    shifts: [{ employeeId: "g", day: "2026-12-05", minutes: 240 }],
    adjustments: [
      { id: "1", date: "2026-12-05", employeeId: "g", kind: "tip", amount: 20, note: "mesa 4" },
      { id: "2", date: "2026-12-05", employeeId: "g", kind: "deduction", amount: 35.5, note: "porção" },
    ],
  });
  const d = p.days[0];
  assert.equal(d.tipAmount, 20);
  assert.equal(d.deductionAmount, 35.5);
  assert.equal(d.totalAmount, 60 + 12 + 20 - 35.5);
  assert.equal(d.payable, true);
  const [row] = buildPayPeople([p]);
  assert.equal(row.dueTipAmount, 20);
  assert.equal(row.dueDeductionAmount, 35.5);
  assert.equal(row.payableTotal, 56.5);
});

test("desconto num dia sem turno abate do total da pessoa e não pede taxa", () => {
  const [p] = buildPayDays({
    employees, nights: [night],
    shifts: [{ employeeId: "g", day: "2026-12-05", minutes: 240 }],
    adjustments: [{ id: "1", date: "2026-12-06", employeeId: "g", kind: "deduction", amount: 30 }],
  });
  const off = p.days.find((d) => d.date === "2026-12-06");
  assert.equal(off.totalAmount, -30);
  assert.equal(off.serviceMissing, false);
  assert.equal(off.payable, true);
  assert.equal(p.payableTotal, 42);
  assert.equal(p.payableDays, 2);
});

test("só desconto: a pessoa fica devendo e não aparece botão de pagar", () => {
  const [row] = buildPayPeople(buildPayDays({ employees, adjustments: [{ id: "1", date: "2026-12-06", employeeId: "g", kind: "deduction", amount: 30 }] }));
  assert.equal(row.dueTotal, -30);
  assert.equal(row.payable, false);
});

test("dia pago guarda gorjeta/desconto no snapshot; lançamento novo depois aparece como diferença", () => {
  const [p] = buildPayDays({
    employees, nights: [night],
    shifts: [{ employeeId: "g", day: "2026-12-05", minutes: 240 }],
    payments: [{ date: "2026-12-05", employeeId: "g", status: "paid", minutes: 240, hours: 4, hourlyRate: 15, hourAmount: 60, serviceAmount: 12, tipAmount: 10, deductionAmount: 0, totalAmount: 82,
      adjustments: [{ id: "1", kind: "tip", amount: 10, note: "x" }] }],
    adjustments: [{ id: "1", date: "2026-12-05", employeeId: "g", kind: "tip", amount: 10 }],
  });
  const d = p.days[0];
  assert.equal(d.paidSnapshot.tipAmount, 10);
  assert.equal(d.paidSnapshot.adjustments.length, 1);
  assert.equal(d.paidSnapshot.adjustments[0].note, "x");
  assert.equal(d.changedAfterPayment, false);
  assert.equal(p.paidTotal, 82);
});

test("pagamento antigo sem campos de gorjeta continua igual", () => {
  const [p] = buildPayDays({
    employees,
    shifts: [{ employeeId: "g", day: "2026-12-05", minutes: 240 }],
    payments: [{ date: "2026-12-05", employeeId: "g", status: "paid", minutes: 240, hours: 4, hourlyRate: 15, hourAmount: 60, serviceAmount: 0, totalAmount: 60 }],
  });
  assert.equal(p.days[0].paidSnapshot.tipAmount, 0);
  assert.equal(p.days[0].paidSnapshot.deductionAmount, 0);
  assert.equal(p.days[0].changedAfterPayment, false);
});

test("lançamentos inválidos são ignorados", () => {
  assert.equal(normalizeAdjustment({ date: "2026-12-05", employeeId: "g", kind: "bonus", amount: 5 }), null);
  assert.equal(normalizeAdjustment({ date: "2026-12-05", employeeId: "g", kind: "tip", amount: 0 }), null);
  assert.equal(normalizeAdjustment({ date: "2026-12-05", employeeId: "g", kind: "tip", amount: 20000 }), null);
  assert.equal(normalizeAdjustment({ date: "05/12", employeeId: "g", kind: "tip", amount: 5 }), null);
});

test("valor digitado em reais", () => {
  assert.equal(parseMoneyInput("12,50"), 12.5);
  assert.equal(parseMoneyInput("R$ 1.234,56"), 1234.56);
  assert.equal(parseMoneyInput("20"), 20);
  assert.equal(parseMoneyInput("12.5"), 12.5);
  assert.ok(Number.isNaN(parseMoneyInput("abc")));
  assert.ok(Number.isNaN(parseMoneyInput("")));
});

test("dashboard não conta gorjeta nem desconto no custo da equipe", () => {
  const people = buildPayDays({
    employees, nights: [night],
    shifts: [{ employeeId: "g", day: "2026-12-05", minutes: 240 }],
    adjustments: [{ id: "1", date: "2026-12-05", employeeId: "g", kind: "tip", amount: 50 }],
  });
  assert.equal(buildDashboard({ people, nights: [night] }).totals.teamCost, 72);
});
