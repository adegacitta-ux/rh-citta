// Academia Città — regras puras (testadas em academia.test.mjs), portadas da demo academia-citta-mvp.
// Aprovação com 80%, 5 questões sorteadas de um banco de 10, 3 tentativas e depois pausa de 24 h,
// sem mostrar o gabarito (só dicas de revisão). Vídeo: libera a avaliação depois de 80% assistido.
// XP: uma vez por aula (evento com id fixo), no mesmo saldo da capivara (gamificationProfiles).
// Recompensa em dinheiro: DESLIGADA (só XP e conquistas). Nada aqui mexe em pagamento.
import { COURSE_VINHOS, LESSONS_VINHOS, QUESTIONS_VINHOS } from "./academia-curso.mjs?v=20261214-academia1";

export const ACADEMY_RULES = Object.freeze({ passPct: 80, maxAttempts: 3, cooldownHours: 24, questionsPerAttempt: 5, keepAttempts: 20 });
export const COURSE = COURSE_VINHOS;
export const LESSONS = LESSONS_VINHOS.slice().sort((a, b) => a.order - b.order);
export const QUESTIONS = QUESTIONS_VINHOS;
export const QUESTIONS_BY_ID = Object.fromEntries(QUESTIONS.map((q) => [q.id, q]));
export const MONEY_REWARDS_ENABLED = false;
const HOUR = 3600 * 1000;

export function lessonById(id) { return LESSONS.find((l) => l.id === id) || null; }
export function lessonXpMap() { return Object.fromEntries(LESSONS.map((l) => [l.id, l.xp])); }

export function shuffle(list, rng = Math.random) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
export function seededRng(seed = 1) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Situação da aula a partir das tentativas enviadas: até 3 reprovações, depois pausa de 24 h. */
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
  return {
    passed, passedAttempt,
    attemptsUsed: cycleFails,
    attemptsLeft: passed ? 0 : Math.max(0, rules.maxAttempts - cycleFails),
    lockedUntil,
    totalSubmitted: sorted.length,
  };
}

/** Sorteia as questões evitando as da última tentativa e, entre as outras, as menos usadas. */
export function selectQuestions(lessonId, previousAttempts = [], rng = Math.random, count = ACADEMY_RULES.questionsPerAttempt) {
  const bank = QUESTIONS.filter((q) => q.lessonId === lessonId && q.active !== false);
  const usage = new Map();
  for (const a of previousAttempts) for (const id of a.questionIds || []) usage.set(id, (usage.get(id) || 0) + 1);
  const last = previousAttempts.slice().sort((a, b) => b.startedAt - a.startedAt)[0];
  const lastIds = new Set(last ? last.questionIds : []);
  return shuffle(bank, rng)
    .map((q, i) => ({ q, i }))
    .sort((x, y) => {
      const lx = lastIds.has(x.q.id) ? 1 : 0, ly = lastIds.has(y.q.id) ? 1 : 0;
      if (lx !== ly) return lx - ly;
      const ux = usage.get(x.q.id) || 0, uy = usage.get(y.q.id) || 0;
      if (ux !== uy) return ux - uy;
      return x.i - y.i;
    })
    .slice(0, Math.min(count, bank.length))
    .map((x) => x.q.id);
}

/** Nova avaliação (fica só no aparelho até enviar). Alternativas também embaralhadas. */
export function newAttempt(lessonId, previousAttempts = [], now = Date.now(), rng = Math.random) {
  const questionIds = selectQuestions(lessonId, previousAttempts, rng);
  const optionOrder = {};
  for (const id of questionIds) optionOrder[id] = shuffle(QUESTIONS_BY_ID[id].options.map((o) => o.id), rng);
  return { lessonId, startedAt: now, questionIds, optionOrder, answers: {} };
}

/** Correção: nota e dicas de revisão, sem revelar a alternativa certa. */
export function gradeAttempt(attempt, rules = ACADEMY_RULES) {
  let correct = 0;
  const wrong = [];
  for (const id of attempt.questionIds) {
    const q = QUESTIONS_BY_ID[id];
    if (q && attempt.answers?.[id] === q.correctOptionId) correct += 1; else wrong.push(id);
  }
  const total = attempt.questionIds.length;
  const scorePct = total ? Math.round((correct / total) * 100) : 0;
  const reviewHints = [...new Set(wrong.map((id) => QUESTIONS_BY_ID[id]?.hint).filter(Boolean))];
  return { correct, total, scorePct, passed: scorePct >= rules.passPct, reviewHints };
}

/** Registro da tentativa enviada (o que vai para o Firestore: sem ordem das alternativas). */
export function submittedRecord(attempt, grade, now = Date.now()) {
  return { startedAt: attempt.startedAt, submittedAt: now, questionIds: attempt.questionIds.slice(), answers: { ...attempt.answers }, scorePct: grade.scorePct, passed: grade.passed };
}

/** Junta os segundos assistidos (pular ou repetir não conta duas vezes). */
export function mergeWatched(watched = [], newSeconds = [], durationSec = 0) {
  const max = Math.max(0, Math.ceil(durationSec || 0));
  const set = new Set(watched);
  for (const s of newSeconds) { const n = Math.floor(s); if (n >= 0 && (!max || n < max)) set.add(n); }
  return [...set].sort((a, b) => a - b);
}
export function watchedPct(watched = [], durationSec = 0) {
  return durationSec > 0 ? Math.min(100, Math.round((watched.length / durationSec) * 100)) : 0;
}

/** Situação de cada aula para a pessoa. Aulas abrem em ordem (a seguinte depois de aprovar a anterior). */
export function lessonStates(progress = {}, now = Date.now()) {
  const lessons = progress?.lessons || {};
  let prevPassed = true;
  return LESSONS.map((lesson) => {
    const p = lessons[lesson.id] || {};
    const st = attemptStatus(p.attempts || [], now);
    const passed = !!p.passedAt || st.passed;
    const best = Math.max(0, ...(p.attempts || []).filter((a) => a.submittedAt).map((a) => a.scorePct || 0));
    const needsVideo = !!lesson.video?.id;
    const videoDone = !needsVideo || !!p.videoDoneAt;
    const state = passed ? "passed" : !prevPassed ? "locked" : st.lockedUntil ? "paused" : "open";
    prevPassed = passed;
    return { lesson, state, passed, best, videoDone, needsVideo, status: st, xp: passed ? (p.xp ?? lesson.xp) : 0 };
  });
}

export function courseSummary(progress = {}, now = Date.now()) {
  const rows = lessonStates(progress, now);
  const done = rows.filter((r) => r.passed).length;
  return { done, total: rows.length, pct: rows.length ? Math.round((done / rows.length) * 100) : 0, xp: rows.reduce((s, r) => s + r.xp, 0), complete: rows.length > 0 && done === rows.length, rows };
}

/** Conquistas (só medalha, sem dinheiro enquanto as recompensas estiverem desligadas). */
export const BADGES = [
  { id: "primeira-aula", emoji: "🎓", label: "Primeira aula", hint: "Seja aprovado(a) em uma aula" },
  { id: "de-primeira", emoji: "🎯", label: "De primeira", hint: "Passe na primeira tentativa" },
  { id: "nota-100", emoji: "💯", label: "Nota 100", hint: "Acerte todas as perguntas" },
  { id: "curso-vinhos", emoji: "🍷", label: "Vinhos para Iniciantes", hint: "Conclua as 3 aulas" },
];
export function earnedBadges(progress = {}) {
  const lessons = progress?.lessons || {};
  const all = Object.values(lessons).flatMap((p) => (p.attempts || []).filter((a) => a.submittedAt));
  const passedIds = new Set(Object.entries(lessons).filter(([, p]) => p.passedAt || (p.attempts || []).some((a) => a.passed)).map(([id]) => id));
  const firstTry = Object.values(lessons).some((p) => { const s = (p.attempts || []).filter((a) => a.submittedAt).sort((a, b) => a.startedAt - b.startedAt); return s[0]?.passed; });
  const out = new Set();
  if (passedIds.size) out.add("primeira-aula");
  if (firstTry) out.add("de-primeira");
  if (all.some((a) => a.scorePct === 100)) out.add("nota-100");
  if (COURSE.lessonIds.every((id) => passedIds.has(id))) out.add("curso-vinhos");
  return out;
}

/** Evento de XP da aula aprovada. Id fixo = no máximo uma vez por aula. */
export function academyXpEvent({ employeeId, lessonId, actorUid }) {
  const lesson = lessonById(lessonId);
  if (!employeeId || !lesson || !(lesson.xp > 0)) return null;
  const idempotencyKey = [employeeId, "academy_lesson", "training", lessonId].join("_");
  return {
    id: idempotencyKey,
    data: { employeeId, eventType: "academy_lesson", sourceType: "training", sourceId: lessonId, points: lesson.xp, reason: ("Academia: " + lesson.title).slice(0, 100), createdBy: actorUid || null, validatedBy: null, idempotencyKey, status: "active" },
  };
}

/** Novo documento de progresso depois de enviar uma avaliação (guarda só as últimas tentativas). */
export function progressAfterSubmit(progress, employeeId, lessonId, record, rules = ACADEMY_RULES) {
  const lessons = { ...(progress?.lessons || {}) };
  const cur = { ...(lessons[lessonId] || {}) };
  cur.attempts = [...(cur.attempts || []), record].slice(-rules.keepAttempts);
  if (record.passed && !cur.passedAt) { cur.passedAt = record.submittedAt; cur.xp = lessonById(lessonId)?.xp || 0; }
  lessons[lessonId] = cur;
  return { employeeId, lessons };
}
export function progressAfterVideo(progress, employeeId, lessonId, mode, now = Date.now()) {
  const lessons = { ...(progress?.lessons || {}) };
  const cur = { ...(lessons[lessonId] || {}) };
  if (!cur.videoDoneAt) { cur.videoDoneAt = now; cur.videoMode = mode === "declarado" ? "declarado" : "player"; }
  lessons[lessonId] = cur;
  return { employeeId, lessons };
}

/** Linhas do painel do RH: uma por pessoa ativa, com aulas aprovadas, melhor nota e tentativas. */
export function adminRows(employees = [], progressDocs = [], now = Date.now()) {
  const byId = new Map(progressDocs.map((p) => [p.employeeId || p.id, p]));
  return employees
    .filter((e) => e.status === "active")
    .map((e) => {
      const p = byId.get(e.id) || {};
      const s = courseSummary(p, now);
      const tries = Object.values(p.lessons || {}).reduce((n, l) => n + (l.attempts || []).length, 0);
      return { id: e.id, name: String(e.fullName || "Colaborador"), summary: s, tries, started: tries > 0 || Object.values(p.lessons || {}).some((l) => l.videoDoneAt) };
    })
    .sort((a, b) => b.summary.done - a.summary.done || Number(b.started) - Number(a.started) || a.name.localeCompare(b.name, "pt-BR"));
}

function esc(v = "") { return String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
/** Conteúdo da aula em HTML seguro (tudo escapado; só **negrito**, títulos, listas e quadros). */
export function renderLessonContent(src) {
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  const out = [];
  let list = null;
  const flush = () => { if (list) out.push(`<${list.tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join("")}</${list.tag}>`); list = null; };
  for (const raw of String(src || "").split("\n")) {
    const line = raw.trim();
    let m;
    if (!line) { flush(); continue; }
    if ((m = line.match(/^- (.*)/)) || (m = line.match(/^\d+\. (.*)/))) {
      const tag = line.startsWith("-") ? "ul" : "ol";
      if (list && list.tag !== tag) flush();
      list ||= { tag, items: [] };
      list.items.push(m[1]);
      continue;
    }
    flush();
    if ((m = line.match(/^## (.*)/))) out.push(`<h4>${inline(m[1])}</h4>`);
    else if ((m = line.match(/^>> (.*)/))) out.push(`<aside class="ac-example"><b>Na prática</b><p>${inline(m[1])}</p></aside>`);
    else if ((m = line.match(/^> (.*)/))) out.push(`<aside class="ac-tip"><b>Dica do Città</b><p>${inline(m[1])}</p></aside>`);
    else out.push(`<p>${inline(line)}</p>`);
  }
  flush();
  return out.join("\n");
}
