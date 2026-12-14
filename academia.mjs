// Academia Città — regras puras (testadas em academia.test.mjs).
// Os cursos, aulas e perguntas ficam no Firestore (academy_courses / academy_lessons) e o RH edita
// em Checklists › Academia. O curso "Vinhos para Iniciantes" (academia-curso.mjs) é só o conteúdo
// inicial, importado uma vez. Aprovação com 80%, 5 perguntas sorteadas, 3 tentativas e pausa de
// 24 h, sem mostrar o gabarito. XP: uma vez por aula (evento com id fixo), valor definido pelo RH.
// Recompensa em dinheiro: DESLIGADA (só XP e conquistas). Nada aqui mexe em pagamento.
import { COURSE_VINHOS, LESSONS_VINHOS, QUESTIONS_VINHOS } from "./academia-curso.mjs?v=20261214-academia1";

export const ACADEMY_RULES = Object.freeze({ passPct: 80, maxAttempts: 3, cooldownHours: 24, questionsPerAttempt: 5, keepAttempts: 20 });
export const LIMITS = Object.freeze({ xpMin: 1, xpMax: 100, minQuestions: 5, maxQuestions: 30, titleMax: 100, summaryMax: 300, contentMax: 20000, questionMax: 300, optionMax: 200, hintMax: 200 });
export const MONEY_REWARDS_ENABLED = false;
const HOUR = 3600 * 1000;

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
export function newId(prefix, rng = Math.random) {
  return prefix + "-" + Math.floor(rng() * 36 ** 8).toString(36).padStart(8, "0");
}

// --- Catálogo (cursos + aulas) ---
/** Cursos publicados (para a equipe) ou todos (RH), em ordem, cada um com suas aulas ativas em ordem. */
export function catalogView(catalog = {}, { admin = false } = {}) {
  const lessons = (catalog.lessons || []).filter((l) => admin || l.active !== false);
  return (catalog.courses || [])
    .filter((c) => admin || c.status === "published")
    .slice()
    .sort((a, b) => (a.order || 0) - (b.order || 0) || String(a.title).localeCompare(String(b.title), "pt-BR"))
    .map((c) => ({ ...c, lessons: lessons.filter((l) => l.courseId === c.id).sort((a, b) => (a.order || 0) - (b.order || 0)) }));
}
export function findLesson(catalog, lessonId) { return (catalog?.lessons || []).find((l) => l.id === lessonId) || null; }

/** Conteúdo inicial: o curso da demo no formato do Firestore (ids das aulas mantidos). */
export function seedCatalog() {
  const course = { id: COURSE_VINHOS.id, title: COURSE_VINHOS.title, subtitle: COURSE_VINHOS.subtitle, emoji: "🍷", status: "published", order: 1 };
  const lessons = LESSONS_VINHOS.map((l) => ({
    id: l.id, courseId: course.id, order: l.order, title: l.title, summary: l.summary, minutes: l.minutes, xp: l.xp,
    video: l.video?.id ? { id: l.video.id, url: l.video.url, minWatchPct: l.video.minWatchPct ?? 80 } : null,
    content: l.content, active: true,
    questions: QUESTIONS_VINHOS.filter((q) => q.lessonId === l.id).map((q) => ({ id: q.id, text: q.text, options: q.options.map((o) => o.text), correct: "abcd".indexOf(q.correctOptionId), hint: q.hint || "" })),
  }));
  return { courses: [course], lessons };
}

// --- Vídeo do YouTube ---
/** Extrai o ID de 11 caracteres de links do YouTube (watch, youtu.be, shorts, embed, live) ou do próprio ID. */
export function youtubeId(input) {
  const s = String(input || "").trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  let url;
  try { url = new URL(s.startsWith("http") ? s : `https://${s}`); } catch { return null; }
  const host = url.hostname.replace(/^(www\.|m\.|music\.)/, "");
  let id = null;
  if (host === "youtu.be") id = url.pathname.split("/")[1];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (url.pathname === "/watch") id = url.searchParams.get("v");
    else { const m = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]{11})/); id = m && m[1]; }
  }
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}
export function mergeWatched(watched = [], newSeconds = [], durationSec = 0) {
  const max = Math.max(0, Math.ceil(durationSec || 0));
  const set = new Set(watched);
  for (const s of newSeconds) { const n = Math.floor(s); if (n >= 0 && (!max || n < max)) set.add(n); }
  return [...set].sort((a, b) => a - b);
}
export function watchedPct(watched = [], durationSec = 0) {
  return durationSec > 0 ? Math.min(100, Math.round((watched.length / durationSec) * 100)) : 0;
}

// --- Validação do que o RH digita ---
const str = (v, max) => String(v ?? "").trim().replace(/\r\n/g, "\n").slice(0, max);
export function cleanCourse(input = {}) {
  const course = {
    title: str(input.title, LIMITS.titleMax).replace(/\s+/g, " "),
    subtitle: str(input.subtitle, 160).replace(/\s+/g, " "),
    emoji: str(input.emoji, 8) || "🎓",
    status: ["published", "archived"].includes(input.status) ? input.status : "draft",
    order: Math.max(0, Math.min(999, Math.round(Number(input.order) || 0))),
  };
  const errors = [];
  if (course.title.length < 3) errors.push("Dê um nome ao curso (pelo menos 3 letras).");
  return { course, errors };
}
export function cleanLesson(input = {}) {
  const errors = [];
  const videoRaw = str(input.videoUrl ?? input.video?.url ?? "", 300);
  const vid = videoRaw ? youtubeId(videoRaw) : null;
  if (videoRaw && !vid) errors.push("O link do vídeo não parece ser do YouTube.");
  const minWatch = Math.round(Number(input.minWatchPct ?? input.video?.minWatchPct ?? 80));
  const questions = (input.questions || []).map((q) => ({
    id: str(q.id, 40) || newId("q"),
    text: str(q.text, LIMITS.questionMax).replace(/\s+/g, " "),
    options: (q.options || []).map((o) => str(o, LIMITS.optionMax).replace(/\s+/g, " ")).slice(0, 4),
    correct: Number.isInteger(Number(q.correct)) && q.correct !== "" && q.correct != null ? Number(q.correct) : -1,
    hint: str(q.hint, LIMITS.hintMax).replace(/\s+/g, " "),
  })).filter((q) => q.text || q.options.some(Boolean));
  const lesson = {
    title: str(input.title, LIMITS.titleMax).replace(/\s+/g, " "),
    summary: str(input.summary, LIMITS.summaryMax).replace(/\s+/g, " "),
    minutes: Math.max(1, Math.min(120, Math.round(Number(input.minutes) || 5))),
    xp: Math.round(Number(input.xp)),
    video: vid ? { id: vid, url: videoRaw.startsWith("http") ? videoRaw : "https://www.youtube.com/watch?v=" + vid, minWatchPct: Math.max(10, Math.min(100, Number.isFinite(minWatch) ? minWatch : 80)) } : null,
    content: str(input.content, LIMITS.contentMax),
    active: input.active !== false,
    questions,
  };
  if (lesson.title.length < 3) errors.push("Dê um título à aula (pelo menos 3 letras).");
  if (!Number.isInteger(lesson.xp) || lesson.xp < LIMITS.xpMin || lesson.xp > LIMITS.xpMax) errors.push(`O XP da aula vai de ${LIMITS.xpMin} a ${LIMITS.xpMax}.`);
  if (!lesson.content && !lesson.video) errors.push("Coloque um texto ou um vídeo na aula.");
  if (questions.length < LIMITS.minQuestions) errors.push(`A aula precisa de pelo menos ${LIMITS.minQuestions} perguntas (sorteamos 5 por avaliação).`);
  if (questions.length > LIMITS.maxQuestions) errors.push(`No máximo ${LIMITS.maxQuestions} perguntas por aula.`);
  questions.forEach((q, i) => {
    if (q.text.length < 3) errors.push(`Pergunta ${i + 1}: escreva a pergunta.`);
    if (q.options.length !== 4 || q.options.some((o) => !o)) errors.push(`Pergunta ${i + 1}: preencha as 4 alternativas.`);
    if (!(q.correct >= 0 && q.correct <= 3)) errors.push(`Pergunta ${i + 1}: marque a alternativa certa.`);
  });
  return { lesson, errors };
}

// --- Avaliação ---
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
  return { passed, passedAttempt, attemptsUsed: cycleFails, attemptsLeft: passed ? 0 : Math.max(0, rules.maxAttempts - cycleFails), lockedUntil, totalSubmitted: sorted.length };
}

/** Sorteia as perguntas evitando as da última tentativa e, entre as outras, as menos usadas. */
export function selectQuestions(lesson, previousAttempts = [], rng = Math.random, count = ACADEMY_RULES.questionsPerAttempt) {
  const bank = lesson?.questions || [];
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

/** Nova avaliação (fica só no aparelho até enviar). Alternativas também embaralhadas (índices). */
export function newAttempt(lesson, previousAttempts = [], now = Date.now(), rng = Math.random) {
  const questionIds = selectQuestions(lesson, previousAttempts, rng);
  const optionOrder = {};
  for (const id of questionIds) optionOrder[id] = shuffle([0, 1, 2, 3], rng);
  return { lessonId: lesson.id, startedAt: now, questionIds, optionOrder, answers: {} };
}
/** A avaliação guardada no aparelho ainda serve? (o RH pode ter mudado as perguntas) */
export function attemptStillValid(attempt, lesson) {
  const ids = new Set((lesson?.questions || []).map((q) => q.id));
  return !!attempt && attempt.lessonId === lesson?.id && Array.isArray(attempt.questionIds) && attempt.questionIds.length > 0 && attempt.questionIds.every((id) => ids.has(id));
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

// --- Progresso da pessoa ---
/** Situação de cada aula de um curso. Aulas abrem em ordem (a seguinte depois de aprovar a anterior). */
export function lessonStates(course, progress = {}, now = Date.now()) {
  const lessons = progress?.lessons || {};
  let prevPassed = true;
  return (course?.lessons || []).map((lesson) => {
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
export function courseSummary(course, progress = {}, now = Date.now()) {
  const rows = lessonStates(course, progress, now);
  const done = rows.filter((r) => r.passed).length;
  return { done, total: rows.length, pct: rows.length ? Math.round((done / rows.length) * 100) : 0, xp: rows.reduce((s, r) => s + r.xp, 0), totalXp: rows.reduce((s, r) => s + (r.lesson.xp || 0), 0), complete: rows.length > 0 && done === rows.length, rows };
}

/** Conquistas (só medalha, sem dinheiro): 3 gerais + 1 por curso publicado. */
export function badgeList(courses = []) {
  return [
    { id: "primeira-aula", emoji: "🎓", label: "Primeira aula", hint: "Seja aprovado(a) em uma aula" },
    { id: "de-primeira", emoji: "🎯", label: "De primeira", hint: "Passe na primeira tentativa" },
    { id: "nota-100", emoji: "💯", label: "Nota 100", hint: "Acerte todas as perguntas" },
    ...courses.map((c) => ({ id: "curso:" + c.id, emoji: c.emoji || "🎓", label: c.title, hint: `Conclua as ${c.lessons?.length || 0} aulas` })),
  ];
}
export function earnedBadges(courses = [], progress = {}) {
  const lessons = progress?.lessons || {};
  const all = Object.values(lessons).flatMap((p) => (p.attempts || []).filter((a) => a.submittedAt));
  const passedIds = new Set(Object.entries(lessons).filter(([, p]) => p.passedAt || (p.attempts || []).some((a) => a.passed)).map(([id]) => id));
  const firstTry = Object.values(lessons).some((p) => { const s = (p.attempts || []).filter((a) => a.submittedAt).sort((a, b) => a.startedAt - b.startedAt); return s[0]?.passed; });
  const out = new Set();
  if (passedIds.size) out.add("primeira-aula");
  if (firstTry) out.add("de-primeira");
  if (all.some((a) => a.scorePct === 100)) out.add("nota-100");
  for (const c of courses) if (c.lessons?.length && c.lessons.every((l) => passedIds.has(l.id))) out.add("curso:" + c.id);
  return out;
}

/** Evento de XP da aula aprovada. Id fixo = no máximo uma vez por aula. Pontos = XP da aula no Firestore. */
export function academyXpEvent({ employeeId, lesson, actorUid }) {
  if (!employeeId || !lesson?.id || !(lesson.xp >= LIMITS.xpMin && lesson.xp <= LIMITS.xpMax)) return null;
  const idempotencyKey = [employeeId, "academy_lesson", "training", lesson.id].join("_");
  return {
    id: idempotencyKey,
    data: { employeeId, eventType: "academy_lesson", sourceType: "training", sourceId: lesson.id, points: lesson.xp, reason: ("Academia: " + lesson.title).slice(0, 100), createdBy: actorUid || null, validatedBy: null, idempotencyKey, status: "active" },
  };
}
export function progressAfterSubmit(progress, employeeId, lesson, record, rules = ACADEMY_RULES) {
  const lessons = { ...(progress?.lessons || {}) };
  const cur = { ...(lessons[lesson.id] || {}) };
  cur.attempts = [...(cur.attempts || []), record].slice(-rules.keepAttempts);
  if (record.passed && !cur.passedAt) { cur.passedAt = record.submittedAt; cur.xp = lesson.xp || 0; }
  lessons[lesson.id] = cur;
  return keepWelcome(progress, { employeeId, lessons });
}
export function progressAfterVideo(progress, employeeId, lessonId, mode, now = Date.now()) {
  const lessons = { ...(progress?.lessons || {}) };
  const cur = { ...(lessons[lessonId] || {}) };
  if (!cur.videoDoneAt) { cur.videoDoneAt = now; cur.videoMode = mode === "declarado" ? "declarado" : "player"; }
  lessons[lessonId] = cur;
  return keepWelcome(progress, { employeeId, lessons });
}

// --- Boas-vindas antes da Academia (Ronan, 14/12) ---
// A pessoa conclui as Boas-vindas uma vez; a data fica no próprio progresso (welcomeDoneAt, ms).
// É só uma ordem de passos na tela, não vale XP nem dinheiro.
export function welcomeDone(progress) { return Number(progress?.welcomeDoneAt) > 0; }
function keepWelcome(progress, next) { return welcomeDone(progress) ? { ...next, welcomeDoneAt: Number(progress.welcomeDoneAt) } : next; }
export function progressAfterWelcome(progress, employeeId, now = Date.now()) {
  return { employeeId, lessons: { ...(progress?.lessons || {}) }, welcomeDoneAt: welcomeDone(progress) ? Number(progress.welcomeDoneAt) : now };
}

/** Linhas do painel do RH para um curso: uma por pessoa ativa. */
export function adminRows(course, employees = [], progressDocs = [], now = Date.now()) {
  const byId = new Map(progressDocs.map((p) => [p.employeeId || p.id, p]));
  const ids = new Set((course?.lessons || []).map((l) => l.id));
  return employees
    .filter((e) => e.status === "active")
    .map((e) => {
      const p = byId.get(e.id) || {};
      const s = courseSummary(course, p, now);
      const mine = Object.entries(p.lessons || {}).filter(([id]) => ids.has(id)).map(([, l]) => l);
      const tries = mine.reduce((n, l) => n + (l.attempts || []).length, 0);
      return { id: e.id, name: String(e.fullName || "Colaborador"), summary: s, tries, started: tries > 0 || mine.some((l) => l.videoDoneAt) };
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
