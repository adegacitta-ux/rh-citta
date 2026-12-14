import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { splitAnswerKey, joinAnswerKey, checkSubmission, previousPassed, rewardAmount, rewardDateKey, nextDateKey, gradeAttempt } from "./academia-prova.mjs";
import { mergeProgress, moneyEarned, seedCatalog } from "./academia.mjs";
import { buildPayDays, normalizeAdjustment } from "./payroll.mjs";

test("prova: o app e o servidor usam o mesmo arquivo", () => {
  assert.equal(readFileSync(new URL("./academia-prova.mjs", import.meta.url), "utf8"), readFileSync(new URL("./functions/academia-prova.mjs", import.meta.url), "utf8"));
});

test("gabarito: sai da aula (equipe) e volta para o RH/servidor", () => {
  const l = seedCatalog().lessons[0];
  const { lesson, key } = splitAnswerKey(l);
  assert.ok(lesson.questions.every((q) => !("correct" in q)), "aula sem gabarito");
  assert.equal(Object.keys(key.answers).length, l.questions.length);
  const back = joinAnswerKey(lesson, key);
  assert.deepEqual(back.questions.map((q) => q.correct), l.questions.map((q) => q.correct));
});

test("envio: confere perguntas da aula, quantidade e respostas", () => {
  const l = seedCatalog().lessons[0];
  const ids = l.questions.slice(0, 5).map((q) => q.id);
  const answers = Object.fromEntries(ids.map((id) => [id, l.questions.find((q) => q.id === id).correct]));
  const ok = checkSubmission(l, { questionIds: ids, answers, startedAt: 1000 }, 5000);
  assert.ok(ok.attempt);
  assert.equal(gradeAttempt(l, ok.attempt).passed, true);
  assert.equal(checkSubmission(l, { questionIds: ids.slice(0, 4), answers }, 5000).error, "perguntas");
  assert.equal(checkSubmission(l, { questionIds: [...ids.slice(0, 4), ids[0]], answers }, 5000).error, "perguntas");
  assert.equal(checkSubmission(l, { questionIds: [...ids.slice(0, 4), "inventada"], answers }, 5000).error, "perguntas");
  assert.equal(checkSubmission(l, { questionIds: ids, answers: { ...answers, [ids[0]]: 7 } }, 5000).error, "respostas");
  assert.equal(checkSubmission(l, { questionIds: ids, answers: { ...answers, [ids[0]]: "1" } }, 5000).error, "respostas");
  assert.equal(checkSubmission(l, { questionIds: ids, answers, startedAt: 99999 }, 5000).attempt.startedAt, 5000, "data do futuro vira agora");
});

test("ordem das aulas e valor da recompensa", () => {
  const ls = [{ id: "a", order: 1 }, { id: "b", order: 2 }, { id: "c", order: 3 }];
  assert.equal(previousPassed(ls, "a", () => false), true);
  assert.equal(previousPassed(ls, "c", (id) => id === "a"), false);
  assert.equal(previousPassed(ls, "c", () => true), true);
  assert.equal(rewardAmount(null), 0);
  assert.equal(rewardAmount({ moneyOn: false, perLesson: 1 }), 0);
  assert.equal(rewardAmount({ moneyOn: true, perLesson: 1 }), 1);
  assert.equal(rewardAmount({ moneyOn: true, perLesson: 50 }), 0, "acima do teto não paga");
  // 14/12/2026 02:00 em Brasília = noite do dia 13
  assert.equal(rewardDateKey(Date.UTC(2026, 11, 14, 5, 0)), "2026-12-13");
  assert.equal(rewardDateKey(Date.UTC(2026, 11, 14, 22, 0)), "2026-12-14");
  assert.equal(nextDateKey("2026-12-31"), "2027-01-01");
});

test("progresso do app + resultado do servidor; aprovação antiga continua valendo", () => {
  const raw = { employeeId: "e", welcomeDoneAt: 5, lessons: { a: { videoDoneAt: 1, passedAt: 9, attempts: [{ startedAt: 1, submittedAt: 2, passed: true }] }, b: { videoDoneAt: 3 } } };
  const res = { lessons: { b: { attempts: [{ startedAt: 4, submittedAt: 5, passed: true }], passedAt: 5, money: 1 } } };
  const m = mergeProgress(raw, res);
  assert.equal(m.welcomeDoneAt, 5);
  assert.equal(m.lessons.a.passedAt, 9);
  assert.equal(m.lessons.b.passedAt, 5);
  assert.equal(m.lessons.b.videoDoneAt, 3);
  assert.equal(moneyEarned(res), 1);
});

test("Pagar/Ganhos: crédito da Academia soma no dia e fica no pagamento", () => {
  assert.ok(normalizeAdjustment({ date: "2026-12-14", employeeId: "e", kind: "academy", amount: 1 }));
  const [p] = buildPayDays({ employees: [{ id: "e", fullName: "Ana" }], adjustments: [{ id: "academia_e_a", date: "2026-12-14", employeeId: "e", kind: "academy", amount: 1 }, { id: "t", date: "2026-12-14", employeeId: "e", kind: "tip", amount: 5 }] });
  const d = p.days[0];
  assert.equal(d.academyAmount, 1);
  assert.equal(d.tipAmount, 5);
  assert.equal(d.totalAmount, 6);
  assert.equal(d.payable, true);
});
