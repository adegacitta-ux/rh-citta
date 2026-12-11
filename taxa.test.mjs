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
