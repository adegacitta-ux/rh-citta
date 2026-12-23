import test from "node:test";
import assert from "node:assert/strict";
import { buildPayDays, calculateMinutesAmount, paymentConflicts, paymentConflictText } from "./payroll.mjs";

const employees = [{ id: "a", fullName: "Ana", hourlyRateHistory: [{ effectiveFrom: "2026-12-01", hourlyRate: 20 }] }];
const paidDoc = (extra) => ({ date: "2026-12-10", employeeId: "a", status: "paid", minutes: 320, hours: 5.33, hourlyRate: 20, serviceAmount: 0, ...extra });
const day = (minutes, payments = []) => buildPayDays({ employees, shifts: [{ employeeId: "a", day: "2026-12-10", minutes }], payments })[0].days[0];

test("horas: multiplica os minutos exatos, sem arredondar as horas antes", () => {
  assert.equal(calculateMinutesAmount(320, 20), 106.67);
  assert.equal(calculateMinutesAmount(300, 20), 100);
  assert.equal(calculateMinutesAmount(1, 15.9), 0.27); // 26,5 centavos sobe
  assert.equal(calculateMinutesAmount(0, 20), 0);
  assert.throws(() => calculateMinutesAmount(-1, 20), RangeError);
  assert.equal(day(320).totalAmount, 106.67);
});

test("dia pago pela conta antiga mantém o valor e não vira 'mudou depois do pagamento'", () => {
  const d = day(320, [paidDoc({ hourAmount: 106.6, totalAmount: 106.6 })]);
  assert.equal(d.paidSnapshot.totalAmount, 106.6);
  assert.equal(d.changedAfterPayment, false);
});

test("dia pago com horas que mudaram de verdade continua avisando", () => {
  assert.equal(day(330, [paidDoc({ hourAmount: 106.6, totalAmount: 106.6 })]).changedAfterPayment, true);
  assert.equal(day(320, [paidDoc({ hourAmount: 106.67, totalAmount: 106.67 })]).changedAfterPayment, false);
});

test("trava: pagar o que já está pago é conflito; em aberto, desfeito ou inexistente não é", () => {
  const items = [
    { label: "Ana em 10/12", current: { status: "paid" } },
    { label: "Ana em 11/12", current: { status: "pending" } },
    { label: "Ana em 12/12", current: null },
  ];
  assert.deepEqual(paymentConflicts(items, true).map((i) => i.label), ["Ana em 10/12"]);
  assert.deepEqual(paymentConflicts(items, false).map((i) => i.label), ["Ana em 11/12", "Ana em 12/12"]);
  assert.match(paymentConflictText([items[0]], true), /Já estava pago: Ana em 10\/12.*Nada foi gravado/);
});
