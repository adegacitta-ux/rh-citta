// Academia Città — regras puras (node --test).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ACADEMY_RULES, LESSONS, QUESTIONS, QUESTIONS_BY_ID, attemptStatus, selectQuestions, newAttempt, gradeAttempt, submittedRecord,
  lessonStates, courseSummary, earnedBadges, academyXpEvent, progressAfterSubmit, progressAfterVideo, mergeWatched, watchedPct,
  renderLessonContent, adminRows, seededRng, lessonXpMap, MONEY_REWARDS_ENABLED
} from "./academia.mjs";

const H = 3600 * 1000;
const T0 = Date.UTC(2026, 11, 14, 15);
const fail = (t) => ({ startedAt: t, submittedAt: t + 60000, questionIds: [], answers: {}, scorePct: 40, passed: false });
const pass = (t, pct = 80) => ({ startedAt: t, submittedAt: t + 60000, questionIds: [], answers: {}, scorePct: pct, passed: true });
const answerAll = (a, right = a.questionIds.length) => { a.questionIds.forEach((id, i) => { const q = QUESTIONS_BY_ID[id]; a.answers[id] = i < right ? q.correctOptionId : q.options.find((o) => o.id !== q.correctOptionId).id; }); return a; };

test("curso: 3 aulas, 10 questões cada, só a aula 1 tem vídeo, dinheiro desligado", () => {
  assert.deepEqual(LESSONS.map((l) => l.id), ["aula-tipos", "aula-uvas", "aula-servico"]);
  for (const l of LESSONS) assert.equal(QUESTIONS.filter((q) => q.lessonId === l.id).length, 10);
  assert.equal(LESSONS[0].video.id, "Ac559iPwbEs");
  assert.equal(MONEY_REWARDS_ENABLED, false);
});

test("XP das aulas é o mesmo do firestore.rules (academyLessonXp)", () => {
  const rules = readFileSync(new URL("./firestore.rules", import.meta.url), "utf8");
  const m = rules.match(/function academyLessonXp\(\) \{\s*return (\{[^}]*\});/);
  assert.ok(m, "mapa academyLessonXp no firestore.rules");
  assert.deepEqual(JSON.parse(m[1].replace(/'/g, '"')), lessonXpMap());
});

test("tentativas: 3 reprovações = pausa de 24 h; depois da pausa volta com 3", () => {
  let s = attemptStatus([fail(T0), fail(T0 + H)], T0 + 2 * H);
  assert.equal(s.attemptsLeft, 1); assert.equal(s.lockedUntil, null);
  const three = [fail(T0), fail(T0 + H), fail(T0 + 2 * H)];
  s = attemptStatus(three, T0 + 3 * H);
  assert.equal(s.attemptsLeft, 0); assert.equal(s.lockedUntil, T0 + 2 * H + 60000 + 24 * H);
  s = attemptStatus(three, T0 + 27 * H);
  assert.equal(s.attemptsLeft, 3); assert.equal(s.lockedUntil, null);
  s = attemptStatus([...three, pass(T0 + 30 * H)], T0 + 31 * H);
  assert.equal(s.passed, true); assert.equal(s.attemptsLeft, 0);
});

test("sorteio: 5 questões da aula, sem repetir as da última tentativa", () => {
  const rng = seededRng(7);
  const first = selectQuestions("aula-uvas", [], rng);
  assert.equal(first.length, ACADEMY_RULES.questionsPerAttempt);
  assert.ok(first.every((id) => QUESTIONS_BY_ID[id].lessonId === "aula-uvas"));
  const second = selectQuestions("aula-uvas", [{ startedAt: 1, questionIds: first }], rng);
  assert.equal(second.filter((id) => first.includes(id)).length, 0);
});

test("correção: 4 de 5 passa, 3 de 5 não; dicas sem revelar a resposta", () => {
  const a = answerAll(newAttempt("aula-tipos", [], T0, seededRng(1)), 4);
  const g = gradeAttempt(a);
  assert.deepEqual([g.correct, g.scorePct, g.passed], [4, 80, true]);
  const b = answerAll(newAttempt("aula-tipos", [], T0, seededRng(2)), 3);
  const g2 = gradeAttempt(b);
  assert.equal(g2.passed, false);
  assert.ok(g2.reviewHints.length >= 1);
  assert.ok(!JSON.stringify(g2).includes("correctOptionId"));
  const rec = submittedRecord(b, g2, T0 + 1000);
  assert.ok(!("optionOrder" in rec));
});

test("aulas abrem em ordem; vídeo obrigatório só na aula 1", () => {
  let rows = lessonStates({ lessons: {} }, T0);
  assert.deepEqual(rows.map((r) => r.state), ["open", "locked", "locked"]);
  assert.equal(rows[0].videoDone, false); assert.equal(rows[1].videoDone, true);
  let p = progressAfterVideo({}, "e1", "aula-tipos", "player", T0);
  assert.equal(lessonStates(p, T0)[0].videoDone, true);
  p = progressAfterSubmit(p, "e1", "aula-tipos", pass(T0, 100));
  rows = lessonStates(p, T0);
  assert.deepEqual(rows.map((r) => r.state), ["passed", "open", "locked"]);
  assert.equal(p.lessons["aula-tipos"].xp, 50);
  assert.equal(courseSummary(p, T0).xp, 50);
});

test("progresso guarda só as últimas 20 tentativas e não perde a aprovação", () => {
  let p = {};
  p = progressAfterSubmit(p, "e1", "aula-uvas", pass(T0));
  const passedAt = p.lessons["aula-uvas"].passedAt;
  for (let i = 0; i < 30; i++) p = progressAfterSubmit(p, "e1", "aula-uvas", fail(T0 + i));
  assert.equal(p.lessons["aula-uvas"].attempts.length, 20);
  assert.equal(p.lessons["aula-uvas"].passedAt, passedAt);
});

test("conquistas: primeira aula, de primeira, nota 100 e curso completo", () => {
  let p = progressAfterSubmit({}, "e", "aula-tipos", fail(T0));
  assert.equal(earnedBadges(p).size, 0);
  p = progressAfterSubmit(p, "e", "aula-tipos", pass(T0 + H));
  assert.deepEqual([...earnedBadges(p)], ["primeira-aula"]);
  p = progressAfterSubmit(p, "e", "aula-uvas", pass(T0 + 2 * H, 100));
  p = progressAfterSubmit(p, "e", "aula-servico", pass(T0 + 3 * H));
  assert.deepEqual([...earnedBadges(p)].sort(), ["curso-vinhos", "de-primeira", "nota-100", "primeira-aula"]);
  assert.equal(courseSummary(p).complete, true);
  assert.equal(courseSummary(p).xp, 160);
});

test("evento de XP: id fixo por aula, pontos da aula, sem validação do RH", () => {
  const ev = academyXpEvent({ employeeId: "emp1", lessonId: "aula-servico", actorUid: "u1" });
  assert.equal(ev.id, "emp1_academy_lesson_training_aula-servico");
  assert.equal(ev.data.points, 60);
  assert.equal(ev.data.validatedBy, null);
  assert.equal(ev.data.idempotencyKey, ev.id);
  assert.equal(academyXpEvent({ employeeId: "emp1", lessonId: "nao-existe" }), null);
});

test("vídeo: segundos repetidos ou pulados não contam duas vezes", () => {
  let w = mergeWatched([], [0, 1, 2, 2, 3], 10);
  w = mergeWatched(w, [3, 4, 50], 10);
  assert.deepEqual(w, [0, 1, 2, 3, 4]);
  assert.equal(watchedPct(w, 10), 50);
  assert.equal(watchedPct(w, 0), 0);
});

test("conteúdo é escapado (sem HTML vindo do texto)", () => {
  const html = renderLessonContent("## Título <b>\n- **forte** <script>\n> dica\n>> exemplo");
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("<strong>forte</strong>"));
  assert.ok(html.includes('class="ac-tip"') && html.includes('class="ac-example"'));
});

test("painel do RH: só ativos, quem fez mais primeiro", () => {
  const emps = [{ id: "a", fullName: "Ana", status: "active" }, { id: "b", fullName: "Bruno", status: "active" }, { id: "c", fullName: "Caio", status: "inactive" }];
  const docs = [{ id: "b", employeeId: "b", lessons: { "aula-tipos": { passedAt: T0, xp: 50, attempts: [pass(T0)] } } }];
  const rows = adminRows(emps, docs, T0);
  assert.deepEqual(rows.map((r) => r.id), ["b", "a"]);
  assert.equal(rows[0].summary.done, 1); assert.equal(rows[1].started, false);
});
