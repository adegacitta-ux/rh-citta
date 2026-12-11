import test from "node:test";
import assert from "node:assert/strict";
import { buildPayDays, buildGoalBonus, buildPayPeople } from "./payroll.mjs";

const employees = [
  { id: "a", fullName: "Ana", pixKey: "ana@pix", hourlyRateHistory: [{ effectiveFrom: "2026-01-01", hourlyRate: 15 }] },
  { id: "b", fullName: "Bia", hourlyRateHistory: [{ effectiveFrom: "2026-01-01", hourlyRate: 20 }] },
  { id: "c", fullName: "Caio", hourlyRateHistory: [{ effectiveFrom: "2026-01-01", hourlyRate: 20 }] },
];

test("one total per person: open days + service share, never the goal bonus (D1)", () => {
  const people = buildPayDays({
    employees,
    shifts: [
      { employeeId: "a", day: "2026-12-01", minutes: 240 },
      { employeeId: "a", day: "2026-12-02", minutes: 120 },
      { employeeId: "b", day: "2026-12-01", minutes: 60 },
      { employeeId: "b", day: "2026-12-03", minutes: null },
    ],
    nights: [{ date: "2026-12-01", participants: [{ uid: "a", amount: 12 }, { uid: "b", amount: 12 }] }],
    payments: [{ date: "2026-12-02", employeeId: "a", status: "paid", totalAmount: 30, minutes: 120, hourAmount: 30 }],
  });
  // Mesmo com a meta batida, o bônus não entra no pagamento do dia.
  const bonus = buildGoalBonus({
    goal: { targetAmount: 100, realizedAmount: 120, bonusFixed: 50 },
    employees,
    shifts: [{ employeeId: "a", minutes: 360 }, { employeeId: "b", minutes: 60 }, { employeeId: "c", minutes: 60 }],
  });
  assert.equal(bonus.reached, true);
  const rows = buildPayPeople(people, bonus);
  const ana = rows.find((r) => r.employeeId === "a");
  assert.equal(ana.dueMinutes, 240);
  assert.equal(ana.dueHourAmount, 60);
  assert.equal(ana.dueServiceAmount, 12);
  assert.equal(ana.bonusDue, undefined);
  assert.equal(ana.dueTotal, 72);
  assert.equal(ana.payableTotal, 72);
  assert.equal(ana.paidTotal, 30);
  assert.equal(ana.workedMinutes, 360); // pagos + em aberto
  assert.equal(ana.workedHourAmount, 90);
  const bia = rows.find((r) => r.employeeId === "b");
  assert.equal(bia.problemDays, 1); // turno em aberto não entra no Pagar
  assert.equal(bia.payableTotal, 32);
  assert.equal(bia.dueTotal, 32);
  assert.equal(bia.paidTotal, 0);
  // Caio só teria bônus (sem dias no período): não ganha cartão no Pagar do dia.
  assert.equal(rows.find((r) => r.employeeId === "c"), undefined);
});

test("people owing nothing go last", () => {
  const people = buildPayDays({
    employees,
    shifts: [{ employeeId: "a", day: "2026-12-01", minutes: 60 }, { employeeId: "b", day: "2026-12-01", minutes: 60 }],
    payments: [{ date: "2026-12-01", employeeId: "a", status: "paid", totalAmount: 15 }],
  });
  const rows = buildPayPeople(people);
  assert.deepEqual(rows.map((r) => r.name), ["Bia", "Ana"]);
  assert.equal(rows[1].dueTotal, 0);
});
