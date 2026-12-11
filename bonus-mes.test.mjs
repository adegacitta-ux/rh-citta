// Bônus da meta pago uma vez por mês, separado da diária (decisão D1, 11/12/2026).
import test from "node:test";
import assert from "node:assert/strict";
import {
  buildGoalBonus, buildPayDays, buildPayPeople, closedBonusMonths, eligibleForBonusMonth,
  goalsEligibleDateKey, isBonusMonthClosed, lastDayOfMonth,
} from "./payroll.mjs";
import { workDayKeyAt } from "./clock.mjs";

const goal = { targetAmount: 1000, realizedAmount: 1000, bonusFixed: 50, bonusPerHour: 2 };
const employees = [
  { id: "a", fullName: "Ana", admissionDate: "2026-01-10" },
  { id: "b", fullName: "Bia", admissionDate: "2026-06-20" },
];

test("T1: meta batida no meio do mês não entra no pagamento do dia", () => {
  const days = buildPayDays({
    employees: [{ id: "a", fullName: "Ana", hourlyRateHistory: [{ effectiveFrom: "2026-01-01", hourlyRate: 10 }] }],
    shifts: [{ employeeId: "a", day: "2026-12-20", minutes: 300 }],
    nights: [{ date: "2026-12-20", participants: [{ uid: "a", amount: 20 }] }],
  });
  const bonus = buildGoalBonus({ goal, shifts: [{ employeeId: "a", minutes: 300 }], employees });
  const [ana] = buildPayPeople(days, bonus);
  assert.equal(bonus.reached, true);
  assert.equal(ana.payableTotal, 70); // 5 h × 10 + taxa 20, sem bônus
});

test("T2: mês corrente não fica pagável, mesmo com a meta batida", () => {
  const r = buildGoalBonus({ goal, shifts: [{ employeeId: "a", minutes: 600 }], employees, monthClosed: false });
  assert.equal(r.rows[0].amount, 70);
  assert.equal(r.rows[0].payable, false);
  assert.equal(r.dueTotal, 0);
});

test("T3: mês fechado com a meta batida: fixo + valor por hora de cada pessoa", () => {
  const r = buildGoalBonus({ goal, shifts: [{ employeeId: "a", minutes: 600 }, { employeeId: "b", minutes: 90 }], employees, monthClosed: true });
  assert.deepEqual(r.rows.map((x) => [x.name, x.amount, x.payable]), [["Ana", 70, true], ["Bia", 53, true]]);
  assert.equal(r.dueTotal, 123);
  assert.equal(r.eligibleCount, 2);
});

test("T3b: mês fechado sem meta batida: ninguém recebe", () => {
  const r = buildGoalBonus({ goal: { ...goal, realizedAmount: 999 }, shifts: [{ employeeId: "a", minutes: 600 }], employees, monthClosed: true });
  assert.equal(r.rows[0].amount, 0);
  assert.equal(r.rows[0].payable, false);
});

test("T4: turno que começa 00:30 do dia 1º conta na noite anterior (mês anterior)", () => {
  // 01/01/2027 00:30 em São Paulo = 03:30 UTC
  assert.equal(workDayKeyAt(new Date("2027-01-01T03:30:00Z")).slice(0, 7), "2026-12");
  assert.equal(workDayKeyAt(new Date("2027-01-01T09:30:00Z")).slice(0, 7), "2027-01");
});

test("mês fechado: só depois da virada das 6h do dia 1º", () => {
  assert.equal(isBonusMonthClosed("2026-12", "2026-12-31"), false);
  assert.equal(isBonusMonthClosed("2026-12", "2027-01-01"), true);
  assert.equal(isBonusMonthClosed("2026-11", "2026-12-11"), true);
  assert.equal(isBonusMonthClosed("2026-12", "2026-12-11"), false);
  assert.equal(isBonusMonthClosed("lixo", "2026-12-11"), false);
  assert.deepEqual(closedBonusMonths("2027-01-05", 3), ["2026-12", "2026-11", "2026-10"]);
  assert.equal(lastDayOfMonth("2028-02"), "2028-02-29");
});

test("T5: elegibilidade é pelo mês do bônus, não pelo dia em que a tela abre", () => {
  // Bia entrou 20/06: completa 6 meses em 20/12.
  assert.equal(goalsEligibleDateKey("2026-06-20"), "2026-12-20");
  assert.equal(eligibleForBonusMonth(employees[1], "2026-11"), false);
  assert.equal(eligibleForBonusMonth(employees[1], "2026-12"), true);
  assert.equal(goalsEligibleDateKey("2026-08-31"), "2027-02-28");
  assert.equal(eligibleForBonusMonth({ admissionDate: "" }, "2026-12"), false);
});

test("T6: liberação manual vale para o mês; sem ela volta a regra dos 6 meses", () => {
  assert.equal(eligibleForBonusMonth({ admissionDate: "2026-11-01", goalsManualOverride: true }, "2026-11"), true);
  assert.equal(eligibleForBonusMonth({ admissionDate: "2026-11-01", goalsManualOverride: false }, "2026-11"), false);
});

test("T7: horas a mais depois do pagamento: mostra diferença, não recalcula o pago", () => {
  const r = buildGoalBonus({
    goal, employees, monthClosed: true,
    shifts: [{ employeeId: "a", minutes: 720 }],
    payments: [{ employeeId: "a", status: "paid", amount: 70, hours: 10 }],
  });
  const a = r.rows[0];
  assert.equal(a.paid, true);
  assert.equal(a.payable, false);
  assert.equal(a.paidAmount, 70);
  assert.equal(a.amount, 74);
  assert.equal(a.changedAfterPayment, true);
  assert.equal(r.dueTotal, 0);
  assert.equal(r.total, 70);
});

test("T8: meta deixa de estar batida depois do pagamento: aviso, pagamento intacto", () => {
  const r = buildGoalBonus({
    goal: { ...goal, realizedAmount: 900 }, employees, monthClosed: true,
    shifts: [{ employeeId: "a", minutes: 600 }],
    payments: [{ employeeId: "a", status: "paid", amount: 70 }],
  });
  assert.equal(r.paidWhileNotReached, true);
  assert.equal(r.paidTotal, 70);
});

test("quem já recebeu continua na lista mesmo sem horas hoje", () => {
  const r = buildGoalBonus({ goal, employees, monthClosed: true, payments: [{ employeeId: "a", status: "paid", amount: 70, employeeName: "Ana" }] });
  assert.equal(r.rows.length, 1);
  assert.equal(r.rows[0].paid, true);
  assert.equal(r.rows[0].payable, false);
});

test("pagamento desfeito (status pending) volta a ficar pagável", () => {
  const r = buildGoalBonus({ goal, employees, monthClosed: true, shifts: [{ employeeId: "a", minutes: 600 }], payments: [{ employeeId: "a", status: "pending", amount: 70 }] });
  assert.equal(r.rows[0].paid, false);
  assert.equal(r.rows[0].payable, true);
});
