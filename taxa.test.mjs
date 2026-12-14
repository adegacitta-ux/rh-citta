import test from "node:test";
import assert from "node:assert/strict";
import { normalizePayoutPercent, servicePayoutAmount, serviceNightCollected, serviceNightPercent, buildRecipientChoices } from "./taxa.mjs";
import { buildDashboard } from "./dashboard.mjs";

test("percentual aceita 20, '30%', '32,5' e recusa 0 ou >100", () => {
  assert.equal(normalizePayoutPercent(20), 20);
  assert.equal(normalizePayoutPercent("30%"), 30);
  assert.equal(normalizePayoutPercent("32,5"), 32.5);
  assert.equal(normalizePayoutPercent(0), null);
  assert.equal(normalizePayoutPercent(101), null);
  assert.equal(normalizePayoutPercent(""), null);
});

test("parte paga = taxa captada × percentual", () => {
  assert.equal(servicePayoutAmount(633.3, 30), 189.99);
  assert.equal(servicePayoutAmount(100, 100), 100);
  assert.equal(servicePayoutAmount(100, 0), 0);
});

test("taxa cheia: usa collectedAmount; noites antigas usam totalAmount (100%)", () => {
  assert.equal(serviceNightCollected({ collectedAmount: 500, totalAmount: 150 }), 500);
  assert.equal(serviceNightCollected({ totalAmount: 120 }), 120);
  assert.equal(serviceNightCollected({ participants: [{ amount: 10 }, { amount: 5 }] }), 15);
  assert.equal(serviceNightPercent({}), 100);
  assert.equal(serviceNightPercent({ payoutPercent: 40 }), 40);
});

test("dashboard calcula faturamento com a taxa cheia, não com a parte paga", () => {
  const d = buildDashboard({ people: [], nights: [{ date: "2026-12-04", collectedAmount: 500, payoutPercent: 30, totalAmount: 150, participants: [{ uid: "a", amount: 150 }] }] });
  assert.equal(d.totals.fee, 500);
  assert.equal(d.totals.revenue, 5000);
});

test("quem recebe: noite nova pré-marca quem trabalhou; correção mantém os salvos", () => {
  const workers = [{ uid: "b", name: "Bia" }, { uid: "a", name: "Ana" }];
  const fresh = buildRecipientChoices({ workers, added: [{ uid: "c", name: "Caio" }] });
  assert.deepEqual(fresh.map((x) => [x.uid, x.selected, x.worked]), [["a", true, true], ["b", true, true], ["c", true, false]]);
  const fix = buildRecipientChoices({ workers, existing: { participants: [{ uid: "a", name: "Ana" }, { uid: "d", name: "Davi" }] } });
  assert.deepEqual(fix.map((x) => [x.uid, x.selected]), [["a", true], ["b", false], ["d", true]]);
});

import { buildHourlyServiceShares, serviceNightMethod, formatShareHours } from "./taxa.mjs";

test("divisão por horas: 300 com 8h e 4h = 200 e 100", () => {
  const r = buildHourlyServiceShares(300, [{ uid: "ana", name: "Ana", minutes: 480 }, { uid: "bru", name: "Bruno", minutes: 240 }]);
  assert.deepEqual(r.shares.map((s) => [s.uid, s.amount, s.minutes]), [["ana", 200, 480], ["bru", 100, 240]]);
  assert.equal(r.totalMinutes, 720);
  assert.deepEqual(r.skipped, []);
});

test("divisão por horas fecha o total em centavos", () => {
  const r = buildHourlyServiceShares(100, [{ uid: "a", minutes: 61 }, { uid: "b", minutes: 59 }, { uid: "c", minutes: 37 }]);
  const sum = Math.round(r.shares.reduce((s, x) => s + x.amount, 0) * 100);
  assert.equal(sum, 10000);
  assert.ok(r.shares.every((s) => Number.isInteger(Math.round(s.amount * 100))));
  const third = buildHourlyServiceShares(10, [{ uid: "a", minutes: 60 }, { uid: "b", minutes: 60 }, { uid: "c", minutes: 60 }]);
  assert.deepEqual(third.shares.map((s) => s.amount), [3.34, 3.33, 3.33]);
});

test("divisão por horas soma turnos da mesma pessoa e deixa fora quem não tem horas", () => {
  const r = buildHourlyServiceShares(90, [
    { uid: "a", name: "Ana", minutes: 120 }, { uid: "a", name: "Ana", minutes: 60 },
    { uid: "b", name: "Bia", minutes: 90 }, { uid: "c", name: "Caio", minutes: 0 },
  ]);
  assert.deepEqual(r.shares.map((s) => [s.uid, s.minutes, s.amount]), [["a", 180, 60], ["b", 90, 30]]);
  assert.deepEqual(r.skipped, [{ uid: "c", name: "Caio" }]);
});

test("divisão por horas recusa total zero ou ninguém com horas", () => {
  assert.throws(() => buildHourlyServiceShares(0, [{ uid: "a", minutes: 60 }]), RangeError);
  assert.throws(() => buildHourlyServiceShares(10, [{ uid: "a", minutes: 0 }]), RangeError);
});

test("forma da divisão: noites antigas são 'igual'", () => {
  assert.equal(serviceNightMethod({}), "equal");
  assert.equal(serviceNightMethod({ distributionMethod: "equal" }), "equal");
  assert.equal(serviceNightMethod({ distributionMethod: "hours" }), "hours");
  assert.equal(formatShareHours(480), "8h");
  assert.equal(formatShareHours(270), "4h30");
});
