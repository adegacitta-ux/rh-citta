import test from "node:test";
import assert from "node:assert/strict";
import {
  aggregatePayroll,
  buildDailyServiceShares,
  buildPayrollClosure,
  calculateHourlyAmount,
  getHourlyRateForDate,
  addDaysToDateKey,
  calculateShiftHours,
} from "./payroll.mjs";

test("calculates approved actual hours against the rate effective on the work date", () => {
  const employee = { hourlyRateHistory: [
    { effectiveFrom: "2026-01-01", hourlyRate: 20 },
    { effectiveFrom: "2026-06-15", hourlyRate: 25.5 },
  ] };
  assert.equal(getHourlyRateForDate(employee, "2026-06-14"), 20);
  assert.equal(getHourlyRateForDate(employee, "2026-06-15"), 25.5);
  assert.equal(getHourlyRateForDate(employee, "2025-12-31"), null);
  assert.equal(getHourlyRateForDate({ hourlyRate: 18, hourlyRateEffectiveFrom: "2026-01-01" }, "2026-02-01"), 18);
  assert.equal(getHourlyRateForDate({ hourlyRate: 18 }, "2026-02-01"), null);
  assert.equal(calculateHourlyAmount(7.25, getHourlyRateForDate(employee, "2026-06-15")), 184.88);
});

test("splits the captured service fee equally among unique daily workers with exact cents", () => {
  const shares = buildDailyServiceShares(10, [
    { uid: "b", name: "Bia" }, { uid: "a", name: "Ana" }, { uid: "a", name: "Ana" },
  ]);
  assert.deepEqual(shares, [
    { uid: "a", name: "Ana", amount: 5 },
    { uid: "b", name: "Bia", amount: 5 },
  ]);
  const uneven = buildDailyServiceShares(10, [{ uid: "c" }, { uid: "a" }, { uid: "b" }]);
  assert.deepEqual(uneven.map((share) => share.amount), [3.34, 3.33, 3.33]);
  assert.equal(uneven.reduce((sum, share) => sum + share.amount, 0), 10);
});

test("monthly totals include approved and paid snapshots, excluding pending/rejected records", () => {
  const rows = aggregatePayroll("2026-06", [
    { id: "approved", date: "2026-06-01", uid: "a", employeeName: "Ana", hours: 4, hourlyRate: 20, totalAmount: 80, status: "approved" },
    { id: "paid", date: "2026-06-02", uid: "a", employeeName: "Ana", hours: 2, hourlyRate: 21, totalAmount: 42, status: "paid" },
    { id: "pending", date: "2026-06-03", uid: "b", employeeName: "Bia", hours: 8, totalAmount: 200, status: "pending_review" },
    { id: "rejected", date: "2026-06-04", uid: "c", employeeName: "Caio", hours: 8, totalAmount: 200, status: "rejected" },
  ], [{ id: "night", date: "2026-06-01", participants: [{ uid: "a", name: "Ana", amount: 12.5 }] }]);
  assert.deepEqual(rows, [{ uid: "a", name: "Ana", hours: 6, hourAmount: 122, serviceAmount: 12.5, entries: 2, nights: 1 }]);
});

test("period close captures immutable values and source identifiers", () => {
  const sourceRows = [{ uid: "a", name: "Ana", hours: 4, hourAmount: 80, serviceAmount: 12.5, entries: 1, nights: 1 }];
  const closure = buildPayrollClosure("2026-06", sourceRows, ["entry-1"], ["night-1"]);
  sourceRows[0].hourAmount = 0;
  assert.equal(closure.rows[0].totalAmount, 92.5);
  assert.deepEqual(closure.sourceEntryIds, ["entry-1"]);
  assert.deepEqual(closure.sourceNightIds, ["night-1"]);
  assert.deepEqual(closure.totals, { hours: 4, hourlyAmount: 80, serviceAmount: 12.5, totalAmount: 92.5 });
});

test("rejects invalid and empty daily distributions", () => {
  assert.throws(() => buildDailyServiceShares(0, [{ uid: "a" }]), RangeError);
  assert.throws(() => buildDailyServiceShares(10, []), RangeError);
  assert.throws(() => calculateHourlyAmount(-1, 20), RangeError);
});

test("adds days to a date key across month and year boundaries", () => {
  assert.equal(addDaysToDateKey("2026-12-31", 1), "2027-01-01");
  assert.equal(addDaysToDateKey("2028-02-28", 1), "2028-02-29");
  assert.equal(addDaysToDateKey("10/12/2026", 1), "");
});

test("calculates manual shift hours using an explicit exit date", () => {
  assert.equal(calculateShiftHours("2026-12-09", "18:00", "2026-12-09", "23:30"), 5.5);
  assert.equal(calculateShiftHours("2026-12-09", "18:00", "2026-12-10", "02:00"), 8);
  assert.equal(calculateShiftHours("2026-12-31", "20:00", "2027-01-01", "03:15"), 7.25);
});

test("rejects manual shifts whose exit is not after the entry", () => {
  // Saída antes da entrada no mesmo dia não vira mais "dia seguinte" automaticamente.
  assert.equal(calculateShiftHours("2026-12-09", "18:00", "2026-12-09", "02:00"), 0);
  assert.equal(calculateShiftHours("2026-12-09", "18:00", "2026-12-09", "18:00"), 0);
  assert.equal(calculateShiftHours("2026-12-09", "18:00", "2026-12-08", "20:00"), 0);
  assert.equal(calculateShiftHours("2026-12-09", "18:00", "2026-12-11", "01:00"), 0);
  assert.equal(calculateShiftHours("2026-12-09", "", "2026-12-09", "20:00"), 0);
});

test("valor-hora de domingo/feriado com volta ao normal", async () => {
  const { getPayRateForDate, buildPayDays } = await import("./payroll.mjs");
  const emp = { id: "a", fullName: "Ana", hourlyRateHistory: [
    { effectiveFrom: "2026-01-01", hourlyRate: 15 },
    { effectiveFrom: "2026-12-01", hourlyRate: 16, specialRate: 22 },
  ] };
  assert.deepEqual(getPayRateForDate(emp, "2026-12-13", true), { rate: 22, special: true });
  assert.deepEqual(getPayRateForDate(emp, "2026-12-12", false), { rate: 16, special: false });
  // Antes de dezembro não havia valor especial: usa o normal.
  assert.deepEqual(getPayRateForDate(emp, "2026-11-01", true), { rate: 15, special: false });
  // Cadastro antigo sem histórico, com campo solto.
  assert.deepEqual(getPayRateForDate({ hourlyRate: 10, specialHourlyRate: 14, hourlyRateEffectiveFrom: "2026-01-01" }, "2026-03-01", true), { rate: 14, special: true });

  const specialDay = (d) => (d === "2026-12-13" ? "sunday" : null);
  const [ana] = buildPayDays({
    employees: [emp], specialDay,
    shifts: [{ employeeId: "a", day: "2026-12-12", minutes: 300 }, { employeeId: "a", day: "2026-12-13", minutes: 300 }, { employeeId: "a", day: "2026-12-06", minutes: 60 }],
    payments: [{ date: "2026-12-06", employeeId: "a", status: "paid", minutes: 60, hours: 1, hourlyRate: 16, hourAmount: 16, serviceAmount: 0, totalAmount: 16 }],
  });
  const byDate = Object.fromEntries(ana.days.map((d) => [d.date, d]));
  assert.equal(byDate["2026-12-12"].hourAmount, 80);
  assert.equal(byDate["2026-12-13"].hourAmount, 110);
  assert.equal(byDate["2026-12-13"].dayType, "sunday");
  assert.equal(byDate["2026-12-13"].specialRate, true);
  // Dia já pago mantém o valor gravado.
  assert.equal(byDate["2026-12-06"].paidSnapshot.totalAmount, 16);
  assert.equal(ana.dueTotal, 190);
});
