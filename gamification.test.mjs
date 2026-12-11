import test from "node:test";
import assert from "node:assert/strict";
import { celebrationKey, shouldCelebrate, counterValueAt, normalizeRoles, rolesFromCandidate, cleanTip, tipsForRoles, pickTip, goalMessage, bonusStage, previousMonthKey, STARTER_TIPS, GAMIFICATION_ROLES, ALL_ROLES } from "./gamification.mjs";

const tips = [
  { id: "a", title: "Geral", active: true, targetRoles: ["todos"] },
  { id: "b", title: "Garçom 1", active: true, targetRoles: ["garcom"] },
  { id: "c", title: "Garçom 2", active: true, targetRoles: ["garcom"] },
  { id: "d", title: "Bar", active: true, targetRoles: ["bar"] },
  { id: "e", title: "Cozinha", active: true, targetRoles: ["cozinha"] },
  { id: "f", title: "Fritadeira", active: true, targetRoles: ["fritadeira"] },
  { id: "g", title: "Garçom desativada", active: false, targetRoles: ["garcom"] },
];
const titles = (list) => list.map((t) => t.title);

test("dicas por função: garçom, bar, cozinha e fritadeira só veem as suas + gerais", () => {
  assert.deepEqual(titles(tipsForRoles(tips, ["garcom"])), ["Geral", "Garçom 1", "Garçom 2"]);
  assert.deepEqual(titles(tipsForRoles(tips, ["bar"])), ["Geral", "Bar"]);
  assert.deepEqual(titles(tipsForRoles(tips, ["cozinha"])), ["Geral", "Cozinha"]);
  assert.deepEqual(titles(tipsForRoles(tips, ["fritadeira"])), ["Geral", "Fritadeira"]);
});
test("mais de uma função junta as dicas, sem repetir", () => {
  assert.deepEqual(titles(tipsForRoles(tips, ["cozinha", "fritadeira", "cozinha"])), ["Geral", "Cozinha", "Fritadeira"]);
});
test("dica desativada nunca aparece; sem função só as gerais; sem dicas → vazio", () => {
  assert.ok(!titles(tipsForRoles(tips, ["garcom"])).includes("Garçom desativada"));
  assert.deepEqual(titles(tipsForRoles(tips, [])), ["Geral"]);
  assert.deepEqual(tipsForRoles(tips.filter((t) => t.id !== "a"), []), []);
  assert.deepEqual(tipsForRoles([], ["bar"]), []);
  assert.equal(pickTip([], { dateKey: "2026-12-11" }), null);
});
test("dica do dia é determinística, muda no dia seguinte e 'Outra dica' percorre todas", () => {
  const list = tipsForRoles(tips, ["garcom"]);
  const a = pickTip(list, { dateKey: "2026-12-11", seed: "emp1" });
  assert.equal(pickTip(list, { dateKey: "2026-12-11", seed: "emp1" }), a);
  assert.notEqual(pickTip(list, { dateKey: "2026-12-12", seed: "emp1" }), a);
  const seen = new Set([0, 1, 2].map((offset) => pickTip(list, { dateKey: "2026-12-11", seed: "emp1", offset }).id));
  assert.equal(seen.size, 3);
});
test("faixas da mensagem da meta", () => {
  assert.equal(goalMessage(0).tone, "start");
  assert.equal(goalMessage(49.9).tone, "start");
  assert.equal(goalMessage(50).tone, "mid");
  assert.equal(goalMessage(79.9).tone, "mid");
  assert.equal(goalMessage(80).tone, "close");
  assert.equal(goalMessage(99.9).tone, "close");
  assert.equal(goalMessage(100).text, "CONQUISTA DESBLOQUEADA! Parabéns, equipe Città!");
  assert.equal(goalMessage(10).text, "Nossa jornada começou! Cada atitude conta.");
  assert.equal(goalMessage(130).tone, "done");
});
test("status do bônus segue o processo real", () => {
  assert.equal(bonusStage({ percent: 60 }).id, "andamento");
  assert.equal(bonusStage({ percent: 100 }).id, "alcancada");
  assert.equal(bonusStage({ percent: 100, monthClosed: true }).id, "conferencia");
  assert.equal(bonusStage({ percent: 100, monthClosed: true, paid: true }).id, "aprovado");
  assert.equal(bonusStage({ percent: 70, monthClosed: true }).id, "nao-atingida");
});
test("funções: normaliza e converte as áreas do cadastro", () => {
  assert.deepEqual(normalizeRoles(["bar", "xpto", "garcom", "bar"]), ["garcom", "bar"]);
  assert.deepEqual(rolesFromCandidate(["Salão / Garçom", "Bar / Bartender", "Caixa"]), ["garcom", "bar"]);
  assert.deepEqual(rolesFromCandidate("Cozinha"), ["cozinha"]);
});
test("cleanTip valida título e função; 'todos' substitui as demais", () => {
  assert.ok(cleanTip({ title: "x", targetRoles: [] }).errors.length === 2);
  const { tip, errors } = cleanTip({ title: " Ofereça sobremesa ", category: "vendas", targetRoles: ["garcom", ALL_ROLES] });
  assert.deepEqual(errors, []);
  assert.equal(tip.title, "Ofereça sobremesa");
  assert.deepEqual(tip.targetRoles, [ALL_ROLES]);
  assert.equal(cleanTip({ title: "abc", category: "??", targetRoles: ["bar"] }).tip.category, "atendimento");
});
test("dicas iniciais: válidas e pelo menos 4 para cada função", () => {
  for (const t of STARTER_TIPS) assert.deepEqual(cleanTip(t).errors, [], t.title);
  for (const r of GAMIFICATION_ROLES) assert.ok(tipsForRoles(STARTER_TIPS.map((t, i) => ({ ...t, id: String(i).padStart(2, "0"), active: true })), [r.id]).length >= 4, r.id);
});
test("mês anterior", () => {
  assert.equal(previousMonthKey("2026-01"), "2025-12");
  assert.equal(previousMonthKey("2026-12"), "2026-11");
});
test("comemoração só uma vez por conquista (pessoa + mês)", () => {
  assert.equal(shouldCelebrate(100, false), true);
  assert.equal(shouldCelebrate(120, true), false);
  assert.equal(shouldCelebrate(99.9, false), false);
  assert.notEqual(celebrationKey("emp1", "2026-12"), celebrationKey("emp1", "2027-01"));
  assert.notEqual(celebrationKey("emp1", "2026-12"), celebrationKey("emp2", "2026-12"));
});
test("contador animado começa em 0 e termina exatamente no percentual real", () => {
  assert.equal(counterValueAt(87.4, 0), 0);
  assert.equal(counterValueAt(87.4, 1), 87.4);
  assert.ok(counterValueAt(87.4, 0.5) > 0 && counterValueAt(87.4, 0.5) < 87.4);
  assert.equal(counterValueAt(87.4, 2), 87.4);
});
