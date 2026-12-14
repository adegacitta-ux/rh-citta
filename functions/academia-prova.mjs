// Academia Città — prova (regras puras). O MESMO arquivo roda no app (academia-prova.mjs) e na função
// do servidor (functions/academia-prova.mjs); o teste confere que as duas cópias são iguais.
// A correção que vale (XP e dinheiro) é a do servidor: o gabarito fica em academy_keys, que só o RH lê.
export const ACADEMY_RULES = Object.freeze({ passPct: 80, maxAttempts: 3, cooldownHours: 24, questionsPerAttempt: 5, keepAttempts: 20 });
const HOUR = 3600 * 1000;

export function attemptStatus(attempts = [], now = Date.now(), rules = ACADEMY_RULES) {
  const sorted = attempts.filter((a) => a && a.submittedAt).slice().sort((a, b) => a.startedAt - b.startedAt);
  let cycleFails = 0, lockedUntil = null, passed = false, passedAttempt = null;
  for (const a of sorted) {
    if (lockedUntil && a.startedAt >= lockedUntil) { cycleFails = 0; lockedUntil = null; }
    if (a.passed) { passed = true; passedAttempt = a; break; }
    cycleFails += 1;
    if (cycleFails >= rules.maxAttempts) lockedUntil = a.submittedAt + rules.cooldownHours * HOUR;
  }
  if (lockedUntil && now >= lockedUntil) { cycleFails = 0; lockedUntil = null; }
  return { passed, passedAttempt, attemptsUsed: cycleFails, attemptsLeft: passed ? 0 : Math.max(0, rules.maxAttempts - cycleFails), lockedUntil, totalSubmitted: sorted.length };
}

/** Correção: nota e dicas de revisão, sem revelar a alternativa certa. */
export function gradeAttempt(lesson, attempt, rules = ACADEMY_RULES) {
  const byId = Object.fromEntries((lesson?.questions || []).map((q) => [q.id, q]));
  let correct = 0;
  const wrong = [];
  for (const id of attempt.questionIds) {
    const q = byId[id];
    const a = attempt.answers?.[id];
    if (q && a !== undefined && a !== null && a !== "" && Number(a) === q.correct) correct += 1; else wrong.push(id);
  }
  const total = attempt.questionIds.length;
  const scorePct = total ? Math.round((correct / total) * 100) : 0;
  const reviewHints = [...new Set(wrong.map((id) => byId[id]?.hint).filter(Boolean))];
  return { correct, total, scorePct, passed: total > 0 && scorePct >= rules.passPct, reviewHints };
}
export function submittedRecord(attempt, grade, now = Date.now()) {
  return { startedAt: attempt.startedAt, submittedAt: now, questionIds: attempt.questionIds.slice(), answers: { ...attempt.answers }, scorePct: grade.scorePct, passed: grade.passed };
}

// --- Gabarito separado da aula ---
/** Separa a aula (a equipe lê) do gabarito (só o RH e o servidor leem). */
export function splitAnswerKey(lesson) {
  const answers = {};
  const questions = (lesson?.questions || []).map((q) => {
    const { correct, ...rest } = q;
    if (Number.isInteger(correct) && correct >= 0 && correct <= 3) answers[q.id] = correct;
    return rest;
  });
  return { lesson: { ...lesson, questions }, key: { answers } };
}
/** Junta o gabarito de volta nas perguntas (RH editando ou servidor corrigindo). */
export function joinAnswerKey(lesson, key) {
  const answers = key?.answers || {};
  return { ...lesson, questions: (lesson?.questions || []).map((q) => ({ ...q, correct: Number.isInteger(answers[q.id]) ? answers[q.id] : (Number.isInteger(q.correct) ? q.correct : -1) })) };
}

// --- Envio da avaliação (conferido no servidor) ---
/** Confere o que o celular mandou: perguntas da aula, sem repetir, quantidade certa e todas respondidas. */
export function checkSubmission(lesson, body = {}, now = Date.now(), rules = ACADEMY_RULES) {
  const bank = new Set((lesson?.questions || []).map((q) => q.id));
  const ids = Array.isArray(body.questionIds) ? body.questionIds.map(String) : [];
  const need = Math.min(rules.questionsPerAttempt, bank.size);
  if (!need || ids.length !== need || new Set(ids).size !== ids.length || !ids.every((id) => bank.has(id))) return { error: "perguntas" };
  const answers = {};
  for (const id of ids) {
    const a = body.answers?.[id];
    if (!Number.isInteger(a) || a < 0 || a > 3) return { error: "respostas" };
    answers[id] = a;
  }
  let startedAt = Number(body.startedAt);
  if (!Number.isFinite(startedAt) || startedAt > now || startedAt < now - 7 * 24 * HOUR) startedAt = now;
  return { attempt: { lessonId: lesson.id, startedAt, questionIds: ids, answers } };
}
/** Aulas abrem em ordem: todas as anteriores do curso precisam estar aprovadas. */
export function previousPassed(courseLessons = [], lessonId, isPassed) {
  const list = courseLessons.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  const i = list.findIndex((l) => l.id === lessonId);
  return i >= 0 && list.slice(0, i).every((l) => isPassed(l.id));
}

// --- Recompensa em dinheiro (app_settings/academia) ---
export const REWARD_MAX = 10;
/** Valor por aula aprovada; 0 quando desligada ou inválida. */
export function rewardAmount(settings) {
  const v = Math.round(Number(settings?.perLesson) * 100) / 100;
  return settings?.moneyOn === true && Number.isFinite(v) && v > 0 && v <= REWARD_MAX ? v : 0;
}
/** Dia do crédito em Ganhos: noite de trabalho em Brasília (antes das 6h conta para a noite anterior). */
export function rewardDateKey(now = Date.now()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now - 6 * HOUR));
}
export function nextDateKey(key) {
  const d = new Date(key + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
