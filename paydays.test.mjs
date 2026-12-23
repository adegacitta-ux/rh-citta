import test from "node:test";
import assert from "node:assert/strict";
import { buildPayDays } from "./payroll.mjs";

const employees = [
  { id: "g", fullName: "Giulia", pixKey: "pix-g", hourlyRateHistory: [{ effectiveFrom: "2026-12-01", hourlyRate: 15 }] },
  { id: "a", fullName: "Angela", hourlyRateHistory: [{ effectiveFrom: "2026-12-01", hourlyRate: 15 }] },
  { id: "n", fullName: "Nova" },
];

test("soma horas do ponto e a parte da taxa por dia", () => {
  const rows = buildPayDays({
    employees,
    shifts: [{ employeeId: "g", name: "Giulia", day: "2026-12-01", minutes: 253 }],
    nights: [{ date: "2026-12-01", participants: [{ uid: "g", name: "Giulia", amount: 12 }] }],
  });
  const day = rows[0].days[0];
  assert.equal(day.hours, 4.22);
  assert.equal(day.hourAmount, 63.25); // 253 min × R$ 15, pelos minutos exatos
  assert.equal(day.serviceAmount, 12);
  assert.equal(day.totalAmount, 75.25);
  assert.equal(rows[0].payableTotal, 75.25);
  assert.equal(day.serviceMissing, false);
});

test("dia pago usa o valor gravado no pagamento e sai do total a pagar", () => {
  const rows = buildPayDays({
    employees,
    shifts: [
      { employeeId: "a", day: "2026-12-04", minutes: 600 },
      { employeeId: "a", day: "2026-12-05", minutes: 120 },
    ],
    payments: [{ date: "2026-12-04", employeeId: "a", status: "paid", totalAmount: 150, hourAmount: 150, serviceAmount: 0, hours: 10, minutes: 600, hourlyRate: 15 }],
    nights: [{ date: "2026-12-04", participants: [{ uid: "a", name: "Angela", amount: 48 }] }],
  });
  const [paid, due] = rows[0].days;
  assert.equal(paid.paid, true);
  assert.equal(paid.changedAfterPayment, true);
  assert.equal(rows[0].paidTotal, 150);
  assert.equal(rows[0].dueTotal, 30);
  assert.equal(due.serviceMissing, true);
});

test("turno em aberto ou sem valor-hora não pode ser pago", () => {
  const rows = buildPayDays({
    employees,
    shifts: [
      { employeeId: "g", day: "2026-12-02", minutes: null },
      { employeeId: "n", day: "2026-12-02", minutes: 300 },
    ],
  });
  const g = rows.find((r) => r.employeeId === "g").days[0];
  const n = rows.find((r) => r.employeeId === "n").days[0];
  assert.deepEqual(g.problems, ["open-shift"]);
  assert.equal(g.payable, false);
  assert.deepEqual(n.problems, ["missing-rate"]);
  assert.equal(n.payable, false);
});

import { buildGoalBonus } from "./payroll.mjs";

test("bônus da meta: fixo + adicional por hora quando a meta é batida", () => {
  const result = buildGoalBonus({
    goal: { targetAmount: 1000, realizedAmount: 1200, bonusFixed: 50, bonusPerHour: 2 },
    employees: [{ id: "g", fullName: "Giulia" }, { id: "a", fullName: "Angela" }],
    shifts: [
      { employeeId: "g", minutes: 600 }, { employeeId: "g", minutes: 300 }, { employeeId: "g", minutes: null },
      { employeeId: "a", minutes: 90 },
    ],
    payments: [{ employeeId: "a", status: "paid", amount: 53 }],
    monthClosed: true,
  });
  assert.equal(result.reached, true);
  const g = result.rows.find((r) => r.employeeId === "g");
  assert.equal(g.hours, 15);
  assert.equal(g.amount, 80);
  assert.equal(result.total, 133);
  assert.equal(result.dueTotal, 80);
});

test("bônus da meta: sem meta batida ou sem elegibilidade, nada a pagar", () => {
  const notReached = buildGoalBonus({ goal: { targetAmount: 1000, realizedAmount: 900, bonusFixed: 50 }, shifts: [{ employeeId: "g", minutes: 60 }] });
  assert.equal(notReached.reached, false);
  const ineligible = buildGoalBonus({
    goal: { targetAmount: 100, realizedAmount: 100, bonusFixed: 50, bonusPerHour: 1 },
    shifts: [{ employeeId: "g", minutes: 60 }], isEligible: () => false,
  });
  assert.equal(ineligible.rows[0].amount, 0);
  assert.equal(ineligible.rows[0].eligible, false);
});
