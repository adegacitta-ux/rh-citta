import test from "node:test";
import assert from "node:assert/strict";
import { buildPayDays, buildGoalBonus, buildPayPeople } from "./payroll.mjs";

const employees = [
  { id: "a", fullName: "Ana", pixKey: "ana@pix", hourlyRateHistory: [{ effectiveFrom: "2026-01-01", hourlyRate: 15 }] },
  { id: "b", fullName: "Bia", hourlyRateHistory: [{ effectiveFrom: "2026-01-01", hourlyRate: 20 }] },
  { id: "c", fullName: "Caio", hourlyRateHistory: [{ effectiveFrom: "2026-01-01", hourlyRate: 20 }] },
];

test("one total per person: open days + service share + goal bonus", () => {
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
  const bonus = buildGoalBonus({
    goal: { targetAmount: 100, realizedAmount: 120, bonusFixed: 50 },
    employees,
    shifts: [{ employeeId: "a", minutes: 360 }, { employeeId: "b", minutes: 60 }, { employeeId: "c", minutes: 60 }],
    payments: [{ employeeId: "b", status: "paid", amount: 50 }],
  });
  const rows = buildPayPeople(people, bonus);
  const ana = rows.find((r) => r.employeeId === "a");
  assert.equal(ana.dueMinutes, 240);
  assert.equal(ana.dueHourAmount, 60);
  assert.equal(ana.dueServiceAmount, 12);
  assert.equal(ana.bonusDue, 50);
  assert.equal(ana.dueTotal, 122);
  assert.equal(ana.payableTotal, 122);
  assert.equal(ana.paidTotal, 30);
  assert.equal(ana.workedMinutes, 360); // pagos + em aberto
  assert.equal(ana.workedHourAmount, 90);
  const bia = rows.find((r) => r.employeeId === "b");
  assert.equal(bia.bonusDue, 0);
  assert.equal(bia.problemDays, 1); // turno em aberto não entra no Pagar
  assert.equal(bia.payableTotal, 32);
  assert.equal(bia.dueTotal, 32);
  assert.equal(bia.paidTotal, 50);
  // Caio só tem bônus (trabalhou no mês, fora do período): ganha cartão próprio.
  const caio = rows.find((r) => r.employeeId === "c");
  assert.equal(caio.days.length, 0);
  assert.equal(caio.payableTotal, 50);
});

test("without a reached goal the bonus is ignored and people owing nothing go last", () => {
  const people = buildPayDays({
    employees,
    shifts: [{ employeeId: "a", day: "2026-12-01", minutes: 60 }, { employeeId: "b", day: "2026-12-01", minutes: 60 }],
    payments: [{ date: "2026-12-01", employeeId: "a", status: "paid", totalAmount: 15 }],
  });
  const bonus = buildGoalBonus({ goal: { targetAmount: 100, realizedAmount: 50, bonusFixed: 50 }, employees, shifts: [{ employeeId: "a", minutes: 60 }] });
  const rows = buildPayPeople(people, bonus);
  assert.deepEqual(rows.map((r) => r.name), ["Bia", "Ana"]);
  assert.equal(rows[1].dueTotal, 0);
  assert.equal(rows[1].bonus, null);
});
