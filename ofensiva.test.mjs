import test from "node:test";
import assert from "node:assert/strict";
import { STREAK, activeWeeks, pausedWeek, streakOf, streakText, weeksLabel, halfwayLine, quizLine } from "./ofensiva.mjs";
import { addBoost } from "./chefao-regras.mjs";
import { capivaraSVG, pecaSVG } from "./capivara.mjs";
import { PIECES, newPieces } from "./capivara-pecas.mjs";

const at = (day, hour = "15:00") => Date.parse(`${day}T${hour}:00-03:00`);
const lessons = (...days) => ({ lessons: Object.fromEntries(days.map((d, i) => ["a" + i, { passedAt: at(d) }])) });
const RECESSO = Object.fromEntries(["2026-12-24", "2026-12-25", "2026-12-27", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04", "2027-01-05", "2027-01-06"].map((d) => [d, ""]));

test("conta semanas seguidas, e a semana em aberto não quebra", () => {
  const progress = lessons("2027-01-13", "2027-01-19", "2027-01-20", "2027-01-31");
  assert.deepEqual(streakOf({ progress, now: at("2027-01-31") }), { count: 3, best: 3, done: true, paused: false, helmet: false });
  const next = streakOf({ progress, now: at("2027-02-05") });
  assert.equal(next.count, 3); assert.equal(next.done, false);
  const lost = streakOf({ progress, now: at("2027-02-09") });
  assert.equal(lost.count, 0); assert.equal(lost.best, 3);
});
test("a semana vira na segunda às 6h", () => {
  assert.deepEqual([...activeWeeks(lessons("2027-01-18"), null, at("2027-02-01"))], ["2027-01-18"]);
  assert.deepEqual([...activeWeeks({ lessons: { a: { passedAt: at("2027-01-18", "05:00") } } }, null, at("2027-02-01"))], ["2027-01-11"]);
});
test("recesso: três semanas fechadas não quebram nem contam, mas aula nelas conta", () => {
  for (const w of ["2026-12-21", "2026-12-28", "2027-01-04"]) assert.equal(pausedWeek(w, RECESSO), true, w);
  assert.equal(pausedWeek("2027-01-11", RECESSO), false);
  assert.equal(pausedWeek("2026-12-21", { "2026-12-24": "", "2026-12-25": "" }), false);
  const p = lessons("2026-12-15", "2027-01-13");
  assert.equal(streakOf({ progress: p, closedDates: RECESSO, now: at("2027-01-14") }).count, 2);
  assert.equal(streakOf({ progress: p, closedDates: {}, now: at("2027-01-14") }).count, 1);
  assert.equal(streakOf({ progress: lessons("2026-12-15", "2026-12-29", "2027-01-13"), closedDates: RECESSO, now: at("2027-01-14") }).count, 3);
});
test("treino conta: pelo registro da semana e, antes dele, pelos períodos de bônus", () => {
  assert.equal(streakOf({ phases: { trained: { "2027-01-11": at("2027-01-12"), "2027-01-18": at("2027-01-20") } }, now: at("2027-01-21") }).count, 2);
  let boosts = [];
  for (const d of ["2027-01-15", "2027-01-16", "2027-01-17", "2027-01-18"]) boosts = addBoost(boosts, at(d));
  assert.equal(boosts.length, 1);
  assert.deepEqual([...activeWeeks(null, { boosts }, at("2027-01-19"))], ["2027-01-11", "2027-01-18"]);
  // o bônus que só termina na semana seguinte não conta por ela
  assert.deepEqual([...activeWeeks(null, { boosts: addBoost([], at("2027-01-17")) }, at("2027-01-19"))], ["2027-01-11"]);
});
test("elmo com 4 semanas, para sempre", () => {
  const p = lessons("2027-01-13", "2027-01-20", "2027-01-27", "2027-02-03");
  assert.equal(STREAK.helmet, 4);
  assert.equal(streakOf({ progress: p, now: at("2027-02-01") }).helmet, false);
  assert.equal(streakOf({ progress: p, now: at("2027-02-04") }).helmet, true);
  const later = streakOf({ progress: p, now: at("2027-06-01") });
  assert.equal(later.count, 0); assert.equal(later.helmet, true);
});
test("dados estranhos não derrubam a tela", () => {
  const s = streakOf({ progress: { lessons: { a: { passedAt: 5 }, b: { passedAt: "x" }, c: null, d: { passedAt: at("2099-01-01") } } }, phases: { trained: { x: null }, boosts: [{}] }, now: at("2027-01-14") });
  assert.deepEqual(s, { count: 0, best: 0, done: false, paused: false, helmet: false });
  assert.equal(streakOf().count >= 0, true);
});
test("textos", () => {
  assert.equal(weeksLabel(1), "1 semana"); assert.equal(weeksLabel(3), "3 semanas seguidas");
  assert.match(streakText({ count: 2, best: 2, done: false, paused: false }), /até domingo/);
  assert.match(streakText({ count: 2, best: 2, done: false, paused: true }), /fica guardada/);
  assert.doesNotMatch(streakText({ count: 0, best: 0 }, { canTrain: false }), /treino/);
  assert.equal(halfwayLine({ article: "A", name: "Barata Gigante" }, () => 0), "Metade já foi! A Barata Gigante está tremendo.");
  assert.match(quizLine(1, () => 0), /Só falta 1 pergunta/);
});
test("elmo prateado: peça própria, troca a folhinha e a coroa; a Lendária segue dourada", () => {
  assert.deepEqual(newPieces({}, { elmo: true }).map((p) => p.id), ["elmo"]);
  assert.ok(PIECES.some((p) => p.id === "elmo"));
  for (let lv = 1; lv <= 5; lv++) {
    const s = capivaraSVG(lv, { gear: { elmo: true } });
    assert.match(s, /rpg-elmo/); assert.doesNotMatch(s, /cap-crown|cap-sprout|cap-gem|undefined|NaN/);
  }
  assert.notEqual(pecaSVG("elmo"), pecaSVG("lendaria"));
  assert.equal(capivaraSVG(3, { gear: { lendaria: true, elmo: true } }), capivaraSVG(3, { gear: { lendaria: true } }));
});
