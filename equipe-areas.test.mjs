import test from "node:test";
import assert from "node:assert/strict";
import { buildTeamAreas, normalizeIdeals, areaStatus, NO_AREA } from "./equipe-areas.mjs";

const team = [
  { id: "1", fullName: "Bia", status: "active", roles: ["garcom", "bar"] },
  { id: "2", fullName: "Ana", status: "active", roles: ["garcom"] },
  { id: "3", fullName: "Caio", status: "active", roles: [] },
  { id: "4", fullName: "Duda", status: "inactive", roles: ["cozinha"] },
  { id: "5", fullName: "Edu", status: "pending", roles: ["bar"] },
  { id: "6", fullName: "Fê", status: "active", roles: ["cozinha", "inventado"] },
];

test("conta só ativos, quem tem várias funções entra em cada área", () => {
  const r = buildTeamAreas(team);
  assert.equal(r.total, 4);
  assert.equal(r.multi, 1);
  const by = Object.fromEntries(r.areas.map((a) => [a.id, a]));
  assert.deepEqual(by.garcom.people.map((p) => p.name), ["Ana", "Bia"]);
  assert.deepEqual(by.garcom.people[1].others, ["Bar"]);
  assert.equal(by.bar.count, 1);
  assert.equal(by.cozinha.count, 1);
  assert.equal(by.fritadeira.count, 0);
  assert.deepEqual(by[NO_AREA].people.map((p) => p.name), ["Caio"]);
});

test("sem ninguém sem função, o cartão Sem área não aparece", () => {
  const r = buildTeamAreas(team.filter((p) => p.id !== "3"));
  assert.equal(r.areas.some((a) => a.id === NO_AREA), false);
});

test("número ideal mostra quantos faltam", () => {
  const r = buildTeamAreas(team, { garcom: 4, bar: 1, cozinha: "x", fritadeira: 2 });
  const by = Object.fromEntries(r.areas.map((a) => [a.id, a]));
  assert.equal(by.garcom.missing, 2);
  assert.equal(by.bar.missing, 0);
  assert.equal(by.cozinha.ideal, null);
  assert.equal(r.missingTotal, 4);
  assert.equal(areaStatus(by.garcom).text, "faltam 2");
  assert.equal(areaStatus(by.bar).text, "no ideal");
  assert.equal(areaStatus(by.cozinha).text, "sem número ideal");
});

test("ideais inválidos são descartados", () => {
  assert.deepEqual(normalizeIdeals({ garcom: 3, bar: -1, cozinha: 2.5, fritadeira: 99, outro: 4 }), { garcom: 3 });
  assert.deepEqual(normalizeIdeals(null), {});
});

test("lista vazia não quebra", () => {
  const r = buildTeamAreas(undefined);
  assert.equal(r.total, 0);
  assert.equal(r.areas.length, 4);
});
