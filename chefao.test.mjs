import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DUO, duoBusy, duoHelps, duoState, duoUntil, hoursLeft, shortName, weekEnd, BOSS_RULES, BOSSES, battleDay, bossWeek, previousWeek, daysLeft, newBoss, newPhaseFoe, foeInfo, forceNeeded, forceOf, newTrainingFoe, BOOST, addBoost, boostedAt, boostHoursLeft, boostPoints, powerBonus, FORCE_LEVELS, applyAnswer } from "./chefao-regras.mjs";
import { PESTS, caught, helpedWeeks } from "./pragario.mjs";
import { BOSS_ART, HENCH_COLORS } from "./chefao-arte.mjs";
import { LEVELS } from "./xp.mjs";
import { LESSONS_ATENDIMENTO_VENDAS } from "./academia-curso-atendimento-vendas.mjs";
import { HARD_QUESTIONS, hardCount } from "./functions/chefao-perguntas.mjs";
import { LESSONS_BOAS_PRATICAS } from "./academia-curso-boas-praticas.mjs";
import { LESSONS_VINHOS } from "./academia-curso.mjs";
import { free, route } from "./cozinha.js";
import { mapPhases, startPhase, nodeAt, mapHeight, MAP_W } from "./chefao-mapa.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const sp = (s) => Date.parse(s + "-03:00");
const fresh = (extra = {}) => ({ index: 0, total: 5, energy: BOSS_RULES.energy, streak: 0, damage: 0, shield: false, over: false, ...extra });
const play = (answers, start = fresh()) => answers.reduce((b, right) => applyAnswer(b, right).battle, start);

test("o app e o servidor usam os mesmos arquivos", () => {
  for (const f of ["chefao-regras.mjs", "capivara-pecas.mjs"]) assert.equal(read("./" + f), read("./functions/" + f), f);
});

test("todo chefão tem desenho, no quadro certo", () => {
  assert.deepEqual(Object.keys(BOSS_ART).sort(), BOSSES.map((b) => b.id).sort());
  for (const b of BOSSES) { const g = BOSS_ART[b.id](); assert.deepEqual([g.w, g.h], [100, 84]); assert.ok(g.d.filter(Boolean).length > 1500); }
});

test("semana vai de segunda a domingo e vira às 6h de segunda", () => {
  assert.equal(bossWeek(sp("2026-12-21T06:00:00")), "2026-12-21");
  assert.equal(bossWeek(sp("2026-12-27T23:30:00")), "2026-12-21");
  assert.equal(bossWeek(sp("2026-12-28T05:59:00")), "2026-12-21"); // noite de domingo ainda
  assert.equal(bossWeek(sp("2026-12-28T06:00:00")), "2026-12-28");
  assert.equal(previousWeek("2026-12-28"), "2026-12-21");
  assert.equal(previousWeek("2027-01-04"), "2026-12-28");
  assert.equal(daysLeft(sp("2026-12-21T12:00:00")), 7);
  assert.equal(daysLeft(sp("2026-12-27T12:00:00")), 1);
});

test("dia da batalha segue a noite de trabalho", () => {
  assert.equal(battleDay(sp("2026-12-23T02:00:00")), "2026-12-22");
  assert.equal(battleDay(sp("2026-12-23T06:00:00")), "2026-12-23");
});

test("acerto tira 10, o terceiro seguido tira 20 e erro zera a sequência", () => {
  assert.equal(play([true, true]).damage, 20);
  assert.equal(play([true, true, true]).damage, 40);
  assert.equal(play([true, true, false, true, true]).damage, 40);
  const all = play([true, true, true, true, true]);
  assert.equal(all.damage, BOSS_RULES.hpPerPerson); assert.equal(all.over, true); assert.equal(all.energy, 3);
});

test("três golpes encerram a batalha; o escudo segura o primeiro", () => {
  assert.equal(play([false, false]).over, false);
  assert.equal(play([false, false, false]).over, true);
  const s = applyAnswer(fresh({ shield: true }), false);
  assert.equal(s.turn.blocked, true); assert.equal(s.battle.energy, 3); assert.equal(s.battle.shield, false);
  assert.equal(play([false, false, false], fresh({ shield: true })).over, false);
});

test("vida do chefão acompanha o tamanho da equipe", () => {
  assert.equal(newBoss({ week: "2026-12-21", fighters: 1 }).maxHp, BOSS_RULES.minHp);
  assert.equal(newBoss({ week: "2026-12-21", fighters: 10 }).maxHp, 600);
});

test("chefão que fugiu volta mais forte, até o limite; derrotado dá lugar ao próximo", () => {
  const prev = { bossId: BOSSES[0].id, level: 1, defeatedAt: null };
  const back = newBoss({ week: "w", previous: prev, fighters: 10 });
  assert.deepEqual([back.bossId, back.level, back.maxHp, back.hp], [BOSSES[0].id, 2, 750, 750]);
  assert.equal(newBoss({ week: "w", previous: { ...prev, level: 5 }, fighters: 10 }).level, BOSS_RULES.maxLevel);
  const next = newBoss({ week: "w", previous: { ...prev, defeatedAt: 1 }, fighters: 10 });
  assert.equal(next.level, 1); assert.equal(next.bossId, BOSSES[1 % BOSSES.length].id);
});

test("mapa: aula concluída abre a fase; vencer a batalha conquista", () => {
  const rows = [{ passed: true, state: "passed" }, { passed: true, state: "passed" }, { passed: false, state: "open" }, { passed: false, state: "paused" }, { passed: false, state: "locked" }]
    .map((r, i) => ({ ...r, lesson: { id: "l" + i } }));
  const p = mapPhases(rows, { cleared: { l0: 1, l2: 1 }, force: 100 }); // l2 conquistada sem aula aprovada não conta
  assert.deepEqual(p.map((x) => x.state), ["won", "open", "next", "next", "locked"]);
  assert.equal(startPhase(p), 1);
  assert.equal(startPhase(mapPhases(rows.slice(0, 2), { cleared: { l0: 1, l1: 1 } })), 1);
});

test("mapa: paradas cabem na tela, mesmo em curso comprido", () => {
  for (let i = 0; i < 20; i++) { const { x, y } = nodeAt(i); assert.ok(x > 30 && x < MAP_W - 30); assert.ok(y + 20 < mapHeight(i + 1)); }
});

test("capanga: uma cor por fase e vida que 4 acertos em 5 sempre vencem", () => {
  for (let order = 1; order <= 12; order++) { const f = newPhaseFoe("x", order); assert.ok(f.tint >= 1 && f.tint <= HENCH_COLORS); assert.equal(foeInfo(f).name, f.name); }
  assert.equal(newPhaseFoe("x", 1).tint, 1);
  for (let miss = 0; miss < 5; miss++) assert.ok(play([0, 1, 2, 3, 4].map((i) => i !== miss)).damage >= BOSS_RULES.phaseHp);
  assert.ok(play([true, true, false, true, false]).damage < BOSS_RULES.phaseHp);
});

test("força: a primeira fase é livre e o XP que falta aparece no mapa", () => {
  assert.deepEqual([1, 2, 3, 4, 20].map(forceNeeded), [0, 100, 200, 300, BOSS_RULES.maxForce]);
  const rows = ["a", "b"].map((id) => ({ passed: true, state: "passed", lesson: { id } }));
  assert.deepEqual(mapPhases(rows, { force: 0 }).map((p) => p.state), ["open", "weak"]);
  assert.deepEqual(mapPhases(rows, { force: 100 }).map((p) => p.state), ["open", "open"]);
  assert.equal(mapPhases(rows, { force: 0, opened: { b: 1 } })[1].state, "open"); // já liberado não tranca de novo
  assert.equal(mapPhases(rows, { force: 0, cleared: { b: 1 } })[1].state, "won");
});

test("força é o XP e nunca fica negativa", () => {
  assert.deepEqual([forceOf(120), forceOf(undefined), forceOf(-5)], [120, 0, 0]);
});

test("treino: dois acertos vencem em qualquer nível, um só não", () => {
  for (const power of [0, 2, 8]) {
    const start = { index: 0, total: BOSS_RULES.trainQuestions, energy: BOSS_RULES.energy, streak: 0, damage: 0, power };
    const play = (answers) => answers.reduce((b, a) => applyAnswer(b, a).battle, start).damage;
    const { hp } = newTrainingFoe(power);
    assert.ok(play([true, false, true]) >= hp); assert.ok(play([false, false, true]) < hp);
  }
});

test("XP turbinado: 48 h, treinar de novo reinicia o prazo e não soma bônus", () => {
  const H = 3600000, t = 1e12, one = addBoost(undefined, t);
  assert.deepEqual(one, [{ from: t, until: t + 48 * H }]);
  const again = addBoost(one, t + 10 * H);
  assert.deepEqual(again, [{ from: t, until: t + 58 * H }]);
  assert.equal(addBoost(again, t + 60 * H).length, 2, "prazo vencido começa outro período");
  assert.deepEqual([t - 1, t, t + 58 * H - 1, t + 58 * H].map((x) => boostedAt(again, x)), [false, true, true, false]);
  assert.deepEqual([boostHoursLeft(again, t + 57.5 * H), boostHoursLeft(again, t + 58 * H), boostHoursLeft(null, t)], [1, 0, 0]);
  let many = []; for (let i = 0; i < 30; i++) many = addBoost(many, t + i * 100 * H);
  assert.equal(many.length, BOOST.keep);
});

test("XP turbinado: +20% só em tarefa e aula; desconto e o próprio bônus ficam de fora", () => {
  const p = (eventType, points, status = "active") => boostPoints({ eventType, points, status });
  assert.deepEqual([p("task_completed", 10), p("academy_lesson", 50), p("task_completed", 1)], [2, 10, 1]);
  for (const type of ["task_adjustment", "recognition", "worked_hours", "punctuality", "training_bonus"]) assert.equal(p(type, 50), 0, type);
  assert.deepEqual([p("task_completed", -10), p("task_completed", 10, "cancelled"), boostPoints(null)], [0, 0, 0]);
});

test("força soma no golpe conforme o nível da capivara", () => {
  assert.deepEqual(FORCE_LEVELS, LEVELS.map((l) => l.min));
  assert.deepEqual([0, 199, 200, 750, 2500, 9000].map(powerBonus), [0, 0, 2, 4, 6, 8]);
  assert.equal(play([true, true, true], fresh({ power: 4 })).damage, 14 + 14 + 24);
});

test("perguntas difíceis: bem formadas, de aulas que existem, com dica que aponta para a aula", () => {
  const lessons = Object.fromEntries([...LESSONS_BOAS_PRATICAS, ...LESSONS_VINHOS, ...LESSONS_ATENDIMENTO_VENDAS].map((l) => [l.id, l]));
  const all = Object.entries(HARD_QUESTIONS).flatMap(([id, list]) => list.map((x) => ({ ...x, lesson: lessons[id] })));
  assert.equal(new Set(all.map((x) => x.id)).size, all.length);
  for (const x of all) {
    assert.ok(x.lesson, x.id); assert.equal(new Set(x.options).size, 4, x.id); assert.equal(x.correct, 0);
    assert.ok(x.text.length <= 300 && x.options.every((o) => o.length <= 90), x.id);
    const title = x.hint.match(/"(.+?)"/)?.[1];
    if (title) assert.ok(x.lesson.content.replaceAll('"', "").includes("## " + title), `${x.id}: ${title}`);
  }
  // não dá para acertar só escolhendo a mais comprida
  const longest = all.filter((x) => x.options.slice(1).every((o) => o.length < x.options[0].length)).length;
  assert.ok(longest / all.length < 0.45, `${longest} de ${all.length}`);
  for (const list of Object.values(HARD_QUESTIONS)) assert.ok(list.length >= hardCount(9));
  assert.deepEqual([1, 2, 3, 7].map(hardCount), [0, 3, 5, 5]);
});

test("dupla: prazo de 48 h que nunca passa do fim da semana", () => {
  assert.equal(weekEnd("2026-12-21"), sp("2026-12-28T06:00:00"));
  assert.equal(duoUntil("2026-12-21", sp("2026-12-22T12:00:00")), sp("2026-12-24T12:00:00"));
  assert.equal(duoUntil("2026-12-21", sp("2026-12-27T12:00:00")), sp("2026-12-28T06:00:00"));
  assert.equal(hoursLeft(1000 + 3600000 * 1.5, 1000), 2);
});

test("dupla: situação muda com o prazo e zera na semana nova", () => {
  const now = sp("2026-12-22T12:00:00"), duo = { id: "x", week: "2026-12-21", status: "convite", role: "de", until: now + 1000 };
  assert.equal(duoState(null, now), "livre");
  assert.equal(duoState(duo, now), "enviado");
  assert.equal(duoState({ ...duo, role: "para" }, now), "recebido");
  assert.equal(duoState(duo, now + 1000), "livre");
  assert.equal(duoState({ ...duo, status: "ativa" }, now + 1000), "vencida");
  assert.equal(duoBusy({ ...duo, status: "ativa" }, now + 1000), false);
  assert.equal(duoBusy({ ...duo, status: "feita" }, now + 1000), true);
  assert.equal(duoState({ ...duo, status: "feita" }, sp("2026-12-28T06:00:00")), "livre");
});

test("dupla: soma forças só quando falta pouco e o prazo vale", () => {
  const now = sp("2026-12-22T12:00:00"), duo = { id: "x", week: "2026-12-21", status: "ativa", until: now + 1000 };
  assert.equal(duoHelps(duo, 200, 200 - DUO.help, now), true);
  assert.equal(duoHelps(duo, 200, 199 - DUO.help, now), false);
  assert.equal(duoHelps(duo, 200, 150, now + 1000), false);
  assert.equal(duoHelps({ ...duo, status: "convite" }, 200, 150, now), false);
});

test("dupla: colega aparece só com nome curto", () => {
  assert.equal(shortName("Ana Maria Souza"), "Ana S.");
  assert.equal(shortName(" Bia "), "Bia");
  assert.equal(shortName(undefined), "Colega");
});

test("Pragário: todo chefão e todo capanga têm entrada, desenho e dica", () => {
  assert.equal(PESTS.length, BOSSES.length + HENCH_COLORS + 1);
  assert.equal(new Set(PESTS.map((p) => p.id)).size, PESTS.length);
  for (const p of PESTS) assert.ok(p.name && p.tip?.length > 20 && p.how, p.id);
  for (const b of BOSSES) assert.ok(BOSS_ART[b.id] && PESTS.some((p) => p.id === b.id));
});

test("Pragário: fase conquistada, treino vencido e chefão derrotado abrem a praga", () => {
  const courses = [{ lessons: [{ id: "a" }, { id: "b" }] }, { lessons: [{ id: "c" }] }];
  assert.deepEqual([...caught(null, courses)], []);
  assert.deepEqual([...caught({ cleared: { b: 1, c: 1, apagada: 1 } }, courses)].sort(), ["capanga1", "capanga2"]);
  assert.deepEqual([...caught({ boosts: [{ from: 1, until: 2 }] }, courses, ["rato"])].sort(), ["baratinha", "rato"]);
  assert.deepEqual(helpedWeeks({ helped: { "2026-12-21": "barata", "2027-01-04": "rato" } }).map(([w]) => w), ["2027-01-04", "2026-12-21"]);
});

test("cozinha: tudo o que tem fala pode ser alcançado e nenhum caminho atravessa móvel", () => {
  const start = { x: 7, y: 12 }, step = { cima: [0, -1], baixo: [0, 1], esquerda: [-1, 0], direita: [1, 0] };
  assert.ok(free(start.x, start.y)); assert.ok(free(3, 5)); assert.ok(free(13, 12)); // onde a capivara e a Baratinha começam
  // geladeira, fogão, bancada, pia, prateleira, mesa, lixo, caixas, cozinheira e as duas portas
  for (const [x, y] of [[2, 2], [5, 2], [8, 2], [10, 2], [13, 2], [8, 8], [1, 8], [14, 6], [11, 4], [15, 10], [7, 14]]) {
    assert.equal(free(x, y), false);
    let at = { ...start }; const path = route(start, x, y); assert.ok(path, `sem caminho até ${x},${y}`);
    for (const d of path) { at = { x: at.x + step[d][0], y: at.y + step[d][1] }; assert.ok(free(at.x, at.y)); }
    assert.equal(Math.abs(at.x - x) + Math.abs(at.y - y), 1);
  }
  assert.deepEqual(route(start, 7, 12), []);
  assert.equal(route(start, 0, 0), null);
});
