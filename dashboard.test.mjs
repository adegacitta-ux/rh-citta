import test from "node:test";
import assert from "node:assert/strict";
import { buildPayDays } from "./payroll.mjs";
import { buildDashboard } from "./dashboard.mjs";

const employees = [
  { id: "a", fullName: "Ana", hourlyRateHistory: [{ effectiveFrom: "2026-01-01", hourlyRate: 15 }] },
  { id: "b", fullName: "Bia", hourlyRateHistory: [{ effectiveFrom: "2026-01-01", hourlyRate: 20 }] },
];

test("dashboard sums cost, paid vs open, revenue and per-night/per-person rows", () => {
  const people = buildPayDays({
    employees,
    shifts: [
      { employeeId: "a", day: "2026-12-04", minutes: 240 }, // sexta
      { employeeId: "b", day: "2026-12-04", minutes: 300 },
      { employeeId: "a", day: "2026-12-05", minutes: 120 }, // sábado
    ],
    nights: [
      { date: "2026-12-04", totalAmount: 100, participants: [{ uid: "a", amount: 50 }, { uid: "b", amount: 50 }] },
    ],
    payments: [
      { date: "2026-12-04", employeeId: "a", status: "paid", minutes: 240, hours: 4, hourlyRate: 15, hourAmount: 60, serviceAmount: 50, totalAmount: 110 },
    ],
  });
  const d = buildDashboard({ people, nights: [{ date: "2026-12-04", totalAmount: 100 }] });
  // Ana: 60+50 (pago) + 30 (aberto, sem taxa). Bia: 100+50 (aberto).
  assert.equal(d.totals.teamCost, 290);
  assert.equal(d.totals.paid, 110);
  assert.equal(d.totals.open, 180);
  assert.equal(d.totals.minutes, 660);
  assert.equal(d.totals.hourAmount, 190);
  assert.equal(d.totals.fee, 100);
  assert.equal(d.totals.revenue, 1000);
  assert.equal(d.totals.hourCostPercent, 19);
  assert.equal(d.totals.nightsWorked, 2);
  assert.equal(d.totals.avgPeoplePerNight, 1.5);
  assert.equal(d.totals.avgCostPerNight, 145);
  assert.deepEqual(d.nights.map((n) => [n.date, n.people, n.teamCost, n.revenue]), [["2026-12-04", 2, 260, 1000], ["2026-12-05", 1, 30, 0]]);
  assert.deepEqual(d.people.map((p) => [p.name, p.minutes, p.nights, p.total, p.open]), [["Ana", 360, 2, 140, 30], ["Bia", 300, 1, 150, 150]]);
  assert.deepEqual(d.weekdays.map((w) => [w.label, w.nights, w.avgRevenue]), [["Sexta", 1, 1000], ["Sábado", 1, 0]]);
});

test("open shift counts as a problem day and empty period is all zeros", () => {
  const people = buildPayDays({ employees, shifts: [{ employeeId: "a", day: "2026-12-06", minutes: null }] });
  const d = buildDashboard({ people, nights: [] });
  assert.equal(d.totals.problemDays, 1);
  assert.equal(d.totals.hourCostPercent, null);
  const empty = buildDashboard();
  assert.equal(empty.totals.teamCost, 0);
  assert.equal(empty.nights.length, 0);
});

test("dashboard: totais de gorjeta e desconto (pagos e em aberto) sem mudar o custo da equipe", () => {
  const people = buildPayDays({
    employees,
    shifts: [
      { employeeId: "a", day: "2026-12-04", minutes: 240 },
      { employeeId: "b", day: "2026-12-05", minutes: 300 },
    ],
    adjustments: [
      { id: "x1", date: "2026-12-05", employeeId: "b", kind: "tip", amount: 30 },
      { id: "x2", date: "2026-12-05", employeeId: "b", kind: "deduction", amount: 12.5 },
    ],
    payments: [
      { date: "2026-12-04", employeeId: "a", status: "paid", minutes: 240, hourAmount: 60, serviceAmount: 0, tipAmount: 20, deductionAmount: 5, totalAmount: 75 },
    ],
  });
  const d = buildDashboard({ people });
  assert.equal(d.totals.tipAmount, 50);
  assert.equal(d.totals.deductionAmount, 17.5);
  assert.equal(d.totals.teamCost, 160);
});
