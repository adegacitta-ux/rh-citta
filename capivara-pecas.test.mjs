import test from "node:test";
import assert from "node:assert/strict";
import { PIECES, gearFor, newPieces } from "./capivara-pecas.mjs";
import { capivaraSVG, pecaSVG } from "./capivara.mjs";
import { seedCatalog, extraSeedCourses } from "./academia.mjs";

const V = seedCatalog().lessons.map((l) => l.id), B = extraSeedCourses()[0].lessons.map((l) => l.id);
const passed = (...ids) => ({ lessons: Object.fromEntries(ids.map((id) => [id, { passedAt: 1 }])) });
const only = (over = {}) => ({ capa: false, escudo: false, espada: false, lendaria: false, ...over });

test("cada peça sai da conquista certa (ids conferidos com os cursos de verdade)", () => {
  assert.deepEqual(gearFor({}), only());
  assert.deepEqual(gearFor(null), only());
  assert.deepEqual(gearFor(passed(...V.slice(0, -1))), only());
  assert.deepEqual(gearFor(passed(...V)), only({ espada: true }));
  assert.deepEqual(gearFor(passed("bp-atendimento")), only({ capa: true }));
  assert.deepEqual(gearFor(passed(...B)), only({ capa: true, escudo: true }));
  assert.deepEqual(gearFor(passed(...V, ...B)), { capa: true, escudo: true, espada: true, lendaria: true });
});
test("vale a aprovação que só está nas tentativas", () => {
  assert.equal(gearFor({ lessons: { "bp-atendimento": { attempts: [{ passed: false }, { passed: true }] } } }).capa, true);
  assert.equal(gearFor({ lessons: { "bp-atendimento": { attempts: [{ passed: false }] } } }).capa, false);
});
test("aula nova ou curso arquivado não tira a peça; aula escondida não impede de ganhar", () => {
  const c = (ids) => [{ id: "curso-vinhos", lessons: ids.map((id) => ({ id })) }];
  assert.equal(gearFor(passed(...V), c([...V, "nova"])).espada, true);
  assert.equal(gearFor(passed(...V), []).espada, true);
  assert.equal(gearFor(passed(...V.slice(1)), c(V.slice(1))).espada, true);
  assert.equal(gearFor(passed(...V.slice(1)), c([])).espada, false);
});
test("peças novas: só o que não tinha antes", () => {
  assert.deepEqual(newPieces(gearFor(passed(...B)), gearFor(passed(...B, ...V))).map((p) => p.id), ["espada", "lendaria"]);
  assert.deepEqual(newPieces(only({ capa: true }), only({ capa: true })), []);
});
test("desenho: sem peças continua igual ao de antes; com peças veste e mantém o rosto triste", () => {
  for (let lv = 1; lv <= 5; lv++) {
    assert.equal(capivaraSVG(lv), capivaraSVG(lv, { gear: only() }));
    assert.match(capivaraSVG(lv), /viewBox="0 0 200 200"/);
    const s = capivaraSVG(lv, { gear: only({ espada: true, capa: true }), sad: true });
    assert.match(s, /rpg-espada/); assert.match(s, /rpg-capa/); assert.match(s, /cap-sad/);
    assert.doesNotMatch(s, /rpg-escudo|cap-cape|undefined|NaN/);
    const g = capivaraSVG(lv, { gear: only({ lendaria: true }) });
    for (const k of ["rpg-elmo", "rpg-peitoral", "rpg-escudo", "rpg-espada", "rpg-capa"]) assert.ok(g.includes(k), k);
    assert.doesNotMatch(g, /cap-crown|cap-sprout|undefined|NaN/);
  }
  for (const p of PIECES) assert.match(pecaSVG(p.id), /^<svg/);
  assert.equal(pecaSVG("nada"), "");
});
