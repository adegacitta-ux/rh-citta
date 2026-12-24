// Academia Città — telas do colaborador (Mais › Academia Città) e do RH (menu lateral › Academia).
// Conteúdo no Firestore: academy_courses (cursos) e academy_lessons (aulas, vídeo e perguntas),
// editados pelo RH. Progresso em academy_progress/{id}. Regras puras em academia.mjs (testadas) e
// segurança no firestore.rules. Leituras: cursos publicados + aulas ativas + 1 progresso ao abrir.
// A avaliação é corrigida no SERVIDOR (função academiaCorrigir): o gabarito fica em academy_keys (só o RH)
// e o resultado em academy_results (só o servidor grava). Com a recompensa ligada (app_settings/academia),
// a função lança R$ por aula aprovada em pay_adjustments (kind "academy"), que aparece em Ganhos e no Pagar.
import { auth, db, firebaseApp } from "./firebase.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-functions.js";
import {
  collection, doc, getDoc, getDocs, query, where, runTransaction, serverTimestamp, setDoc, updateDoc, writeBatch
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import {
  ACADEMY_RULES, LIMITS, catalogView, findLesson, seedCatalog, extraSeedCourses, staleDraftLessons, fixedBoasPraticas, lessonStates, courseSummary, badgeList,
  earnedBadges, newAttempt, attemptStillValid, progressAfterVideo, mergeProgress, moneyEarned, splitAnswerKey, joinAnswerKey, rewardAmount, REWARD_MAX,
  nextLesson, welcomeDone, progressAfterWelcome, mergeWatched, watchedPct, renderLessonContent, teamProgress, progressAfterWatch, shouldSaveWatch, cleanCourse, cleanLesson, newId, selectQuestions, parseCourseFile, courseFileAction
} from "./academia.mjs?v=20261224-dia1";
import { WELCOME, WELCOME_LIMITS, cleanWelcome, welcomeForSave, welcomeHtml } from "./boas-vindas.mjs?v=20261214-bvedit1";
import { PIECES, gearFor, newPieces } from "./capivara-pecas.mjs?v=20261223-ofensiva1";
import { capivaraSVG, pecaSVG } from "./capivara.mjs?v=20261223-ofensiva1";
import { playPlim } from "./som.mjs?v=20261214-som1";
import { forceOf, powerBonus, bossById, bossWeek, battleDay, daysLeft, BOOST, addBoost, boostHoursLeft, DUO, duoState, duoHelps, hoursLeft } from "./chefao-regras.mjs?v=20261223-cozinha1";
import { STREAK, streakOf, streakText, weeksLabel, halfwayLine, quizLine, passLine, failLine } from "./ofensiva.mjs?v=20261223-ofensiva1";
import { normalizeClosedDates } from "./reservas-publico.mjs?v=20261222-semexpediente1";
import { levelFor } from "./xp.mjs?v=20261222-naofez3";
import { PESTS, caught, helpedWeeks } from "./pragario.mjs?v=20261223-cozinha1";

const COURSES = "academy_courses";
const LESSONS = "academy_lessons";
const PROGRESS = "academy_progress";
const RESULTS = "academy_results";
const KEYS = "academy_keys";
const SETTINGS = ["app_settings", "academia"];
const BOSS = "academy_boss";
const PHASES = "academy_phases";
const WELCOME_DOC = ["app_settings", "boasvindas"];
const FN_REGION = "southamerica-east1";
let corrigir = null;
function corrigirFn() { corrigir ||= httpsCallable(getFunctions(firebaseApp, FN_REGION), "academiaCorrigir", { timeout: 20000 }); return corrigir; }
let lutar = null;
function lutarFn() { lutar ||= httpsCallable(getFunctions(firebaseApp, FN_REGION), "chefaoBatalha", { timeout: 20000 }); return lutar; }
const brl = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function esc(v = "") { return String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function help(title, lines) {
  return '<details class="emp-help"><summary>ⓘ ' + esc(title) + "</summary>" + lines.map((l) => "<p>" + esc(l) + "</p>").join("") + "</details>";
}
function untilLabel(ms) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(ms)).replace(".", "");
}
function agoLabel(ms) {
  const min = Math.round((Date.now() - ms) / 60000);
  if (min < 60) return min <= 1 ? "agora" : `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" }).format(new Date(ms));
}
function store(key, value) { try { if (value === undefined) return JSON.parse(localStorage.getItem(key) || "null"); if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); } catch (e) { return null; } }
const docs = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

// Partes da tela da aula usadas pela equipe e pela prévia do RH.
function lessonBody(lesson, { pct = 0, videoDone = false, preview = false } = {}) {
  const min = lesson.video?.minWatchPct ?? 80;
  return `
    <p class="muted">${esc(lesson.summary || "")}</p>
    ${lesson.video?.id ? (preview
      ? `<div class="ac-video"><iframe class="ac-player" src="https://www.youtube-nocookie.com/embed/${esc(lesson.video.id)}?rel=0&playsinline=1" title="Vídeo da aula" allow="encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>
         <div class="ac-watch"><small>A avaliação libera depois de ${min}% do vídeo assistido.</small></div>`
      : `<div class="ac-video"><div id="acPlayer" class="ac-player"><p class="muted">Carregando vídeo…</p></div></div>
         <div class="ac-watch" id="acWatch">${videoDone ? "✓ Vídeo assistido" : `<div class="ac-progress"><i style="width:${pct}%"></i></div><small>Assistido: <b data-ac-pct>${pct}</b>% · a avaliação libera em ${min}%</small>`}</div>`) : ""}
    <div class="ac-content">${renderLessonContent(lesson.content)}</div>`;
}

// =====================================================================
// Colaborador
// =====================================================================
// Boas-vindas concluídas? (1 leitura do próprio progresso; usada pela tela Boas-vindas e pelo aviso no Ponto)
export async function loadWelcomeDone(employeeId) {
  const snap = await getDoc(doc(db, PROGRESS, employeeId));
  const done = welcomeDone(snap.exists() ? snap.data() : null);
  if (done && st.employeeId === employeeId && st.progress) { st.progress = { ...st.progress, welcomeDoneAt: snap.data().welcomeDoneAt }; st.rawProgress = { ...st.rawProgress, welcomeDoneAt: snap.data().welcomeDoneAt }; }
  return done;
}
// Texto das Boas-vindas: o que o RH editou, ou o texto aprovado (sem documento ou sem internet).
export async function loadWelcomeText() {
  try { const snap = await getDoc(doc(db, ...WELCOME_DOC)); return snap.exists() ? cleanWelcome(snap.data()) : WELCOME; }
  catch (e) { console.warn("RH Città - texto das boas-vindas:", e?.code || e); return WELCOME; }
}
export async function markWelcomeDone(employeeId) {
  let saved = null;
  await runTransaction(db, async (tx) => {
    const ref = doc(db, PROGRESS, employeeId);
    const cur = await tx.get(ref);
    saved = progressAfterWelcome(cur.exists() ? cur.data() : null, employeeId);
    tx.set(ref, { ...saved, updatedAt: serverTimestamp() });
  });
  if (st.employeeId === employeeId && st.progress) { st.progress = { ...st.progress, welcomeDoneAt: saved.welcomeDoneAt }; st.rawProgress = { ...st.rawProgress, welcomeDoneAt: saved.welcomeDoneAt }; }
  return true;
}
const st = { employeeId: null, catalog: null, courses: [], progress: null, rawProgress: null, results: null, settings: null, boss: null, phases: null, beaten: null, closed: null, force: 0, phaseId: null, training: false, cheered: null, colegas: null, duoBusy: false, duoError: "", mapAt: {}, loadedAt: 0, loading: null, name: "", view: "home", courseId: null, lessonId: null, attempt: null, result: null, saving: false };
const attemptKey = (lid) => `rhCittaAcademiaTentativa:${st.employeeId}:${lid}`;
const watchKey = (lid) => `rhCittaAcademiaVideo:${st.employeeId}:${lid}`;
const curCourse = () => st.courses.find((c) => c.id === st.courseId) || null;
const curLesson = () => findLesson(st.catalog, st.lessonId);

export function mountAcademy({ employeeId, name = "", openWelcome, openAcademy }) {
  // Outra pessoa entrou neste celular: não reaproveita o progresso de quem estava antes.
  if (st.employeeId !== employeeId) Object.assign(st, { catalog: null, courses: [], progress: null, rawProgress: null, results: null, settings: null, boss: null, phases: null, beaten: null, closed: null, force: 0, phaseId: null, training: false, cheered: null, mapAt: {}, loadedAt: 0, loading: null, view: "home", courseId: null, lessonId: null, attempt: null, result: null });
  st.employeeId = employeeId;
  st.name = name;
  paintLessonCard();
  if (openAcademy) st.openAcademy = openAcademy;
  if (openWelcome) st.openWelcome = openWelcome;
  const root = document.getElementById("employeeAcademy");
  if (!root || root.dataset.bound) return;
  root.dataset.bound = "1";
  root.addEventListener("click", onClick);
  root.addEventListener("change", onChange);
  root.addEventListener("submit", (e) => { e.preventDefault(); submitQuiz(); });
  document.getElementById("employeeLessonCard")?.addEventListener("click", onNudgeClick);
  document.getElementById("employeeGameBanner")?.addEventListener("click", onGameBannerClick);
  // O app reabre na última aba: se for a Academia, carrega já (a aba abriu antes desta montagem).
  if (root.closest("[data-emp-view]")?.hidden === false) refreshAcademy(); else refreshLessonCard();
}

// --- Cartão "Continuar aula" no Ponto (Ronan, 20/12) ---
// Fica abaixo do ponto e nunca atrapalha a marcação: se a leitura falhar, só não aparece.
// O ✕ esconde até o dia seguinte, neste celular. Não vale nada além do que a aula já vale.
const NUDGE_MAX_AGE = 30 * 60000;
const nudgeKey = () => `rhCittaAulaDepois:${st.employeeId}`;
const nudgeDay = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
export async function refreshLessonCard() {
  if (!document.getElementById("employeeLessonCard") || !st.employeeId) return;
  if (store(nudgeKey()) === nudgeDay() && store(gameBannerKey())) { paintLessonCard(); return; }
  if (!st.progress || Date.now() - st.loadedAt > NUDGE_MAX_AGE) {
    try { await loadAcademy(); } catch (e) { console.warn("RH Città - cartão da aula:", e?.code || e); }
  }
  paintLessonCard();
}
function paintLessonCard() {
  const box = document.getElementById("employeeLessonCard");
  if (!box) return;
  if (paintGameBanner()) { box.innerHTML = ""; return; } // um convite por vez
  const n = st.progress && store(nudgeKey()) !== nudgeDay() ? nextLesson(st.courses, st.progress) : null;
  if (!n) { box.innerHTML = ""; return; }
  const min = n.lesson.minutes || 5, money = rewardAmount(st.settings);
  const title = n.quizOnly ? "Falta só a avaliação" : `Que tal ${min} min de aula?`;
  box.innerHTML = `<div class="emp-card emp-lesson-card">
      <div class="emp-lesson-head"><span class="emp-lesson-icon" aria-hidden="true">${esc(n.course.emoji || "🎓")}</span>
        <span class="emp-lesson-text"><b>${title}</b><span>${esc(n.lesson.title)}</span><small>${esc(n.course.title)} · aula ${n.index} de ${n.total} · vale ${n.lesson.xp} XP${money ? " + " + brl(money) : ""}</small></span>
        <button type="button" class="emp-welcome-close" data-lesson-later aria-label="Esconder até amanhã">✕</button></div>
      <button type="button" class="btn btn-light emp-btn" data-lesson-go data-course="${esc(n.course.id)}" data-lesson="${esc(n.lesson.id)}">${n.started ? "Continuar aula" : "Começar aula"}</button>
    </div>`;
}
// --- Banner do jogo no Ponto (Ronan, 23/12): aparece uma vez só para cada pessoa ---
// "Visto" só depois de 1 s na tela; até fechar o app ele continua ali. Fica guardado neste celular, e
// quem já mexeu no jogo (academy_phases) não vê nem em outro aparelho. Precisa das boas-vindas concluídas.
const gameBannerKey = () => `rhCittaJogoVisto:${st.employeeId}`;
let gameBanner = null, gameBannerWatch = null; // gameBanner: pessoa para quem está aberto agora
function paintGameBanner() {
  const box = document.getElementById("employeeGameBanner");
  if (!box) return false;
  const news = st.boss && st.phases && welcomeDone(st.progress) && st.courses.length && !Object.keys(st.phases).length && !store(gameBannerKey());
  if (news) gameBanner = st.employeeId;
  if (gameBanner !== st.employeeId) { box.innerHTML = ""; return false; }
  if (box.firstElementChild) return true;
  const ready = Object.values(st.progress?.lessons || {}).some((l) => l?.passedAt);
  box.innerHTML = `<div class="emp-card emp-game-banner">
      <button type="button" class="emp-welcome-close" data-game-close aria-label="Fechar aviso">✕</button>
      <canvas width="100" height="84" aria-hidden="true"></canvas>
      <div><small>NOVIDADE NA ACADEMIA</small><b>O jogo da capivara chegou!</b>
        <p>${ready ? "Responda certo para atacar o chefão da semana e chame um colega para o golpe em dupla." : "Passe na sua primeira aula e enfrente o chefão da semana junto com a equipe."}</p></div>
      <button type="button" class="btn btn-dark emp-btn" data-game-open>${ready ? "Conhecer o jogo" : "Ir para a Academia"}</button>
    </div>`;
  const cv = box.querySelector("canvas"), key = gameBannerKey();
  import("./chefao-arte.mjs?v=20261224-dia1").then((art) => cv.getContext("2d").drawImage(art.bossCanvas("barata"), 0, 0)).catch((e) => { cv.remove(); console.warn("RH Città - banner do jogo:", e); });
  let timer = 0;
  const seen = () => { // coberto pelo tutorial ou por um aviso não conta: tenta de novo
    const card = box.firstElementChild;
    if (!card) return;
    const r = card.getBoundingClientRect();
    if (!card.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))) { timer = setTimeout(seen, 1000); return; }
    store(key, "1"); gameBannerWatch?.disconnect();
  };
  gameBannerWatch?.disconnect();
  gameBannerWatch = new IntersectionObserver(([e]) => {
    clearTimeout(timer);
    if (e.isIntersecting) timer = setTimeout(seen, 1000);
  }, { threshold: 0.6 });
  gameBannerWatch.observe(box.firstElementChild);
  return true;
}
function onGameBannerClick(event) {
  const open = event.target.closest("[data-game-open]");
  if (!open && !event.target.closest("[data-game-close]")) return;
  store(gameBannerKey(), "1");
  gameBannerWatch?.disconnect();
  gameBanner = null;
  document.getElementById("employeeGameBanner").innerHTML = "";
  paintLessonCard();
  if (open) { st.view = "home"; st.courseId = null; st.openAcademy?.(); }
}
function onNudgeClick(event) {
  if (event.target.closest("[data-lesson-later]")) { store(nudgeKey(), nudgeDay()); paintLessonCard(); return; }
  const go = event.target.closest("[data-lesson-go]");
  if (!go) return;
  st.courseId = go.dataset.course; st.lessonId = go.dataset.lesson; st.view = "lesson"; st.result = null;
  st.openAcademy?.();
  saveWatch(st.lessonId, 0);
}

// Uma leitura só por vez, dividida entre a tela da Academia e o cartão do Ponto.
function loadAcademy() {
  if (st.loading) return st.loading;
  const employeeId = st.employeeId;
  const job = (async () => {
    const [cSnap, lSnap, pSnap, rSnap, sSnap, boss, phases, force, closed] = await Promise.all([
      getDocs(query(collection(db, COURSES), where("status", "==", "published"))),
      getDocs(query(collection(db, LESSONS), where("active", "==", true))),
      getDoc(doc(db, PROGRESS, employeeId)),
      getDoc(doc(db, RESULTS, employeeId)).catch(() => null),
      getDoc(doc(db, ...SETTINGS)).catch(() => null),
      // Sem as regras novas publicadas a leitura falha e o cartão do chefão simplesmente não aparece.
      getDoc(doc(db, BOSS, bossWeek())).then((s) => ({ data: s.exists() ? s.data() : null })).catch(() => null),
      getDoc(doc(db, PHASES, employeeId)).then((s) => (s.exists() ? s.data() : {})).catch(() => null),
      getDoc(doc(db, "gamificationProfiles", employeeId)).then((s) => forceOf(s.data()?.totalXp)).catch(() => 0),
      // Dias sem expediente (Reservas): sem essa leitura a ofensiva não aparece, para não dizer que ela se perdeu.
      getDoc(doc(db, "reservation_public", "config")).then((s) => normalizeClosedDates(s.data()?.closedDates)).catch(() => null),
    ]);
    if (st.employeeId !== employeeId) return;
    st.boss = boss;
    st.phases = phases;
    st.force = force;
    st.closed = closed;
    st.catalog = { courses: docs(cSnap), lessons: docs(lSnap) };
    st.courses = catalogView(st.catalog).filter((c) => c.lessons.length);
    st.rawProgress = pSnap.exists() ? pSnap.data() : { employeeId, lessons: {} };
    st.results = rSnap?.exists() ? rSnap.data() : { employeeId, lessons: {} };
    st.settings = sSnap?.exists() ? sSnap.data() : null;
    st.progress = mergeProgress(st.rawProgress, st.results);
    st.loadedAt = Date.now();
    if (st.view !== "home" && st.view !== "boss" && st.view !== "map" && st.view !== "duo" && st.view !== "album" && !curCourse()) st.view = "home";
  })().finally(() => { if (st.loading === job) st.loading = null; });
  st.loading = job;
  return job;
}

// Ofensiva (ofensiva.mjs): null quando não deu para ler os treinos ou os dias fechados.
const myStreak = () => (st.phases && st.closed ? streakOf({ progress: st.progress, phases: st.phases, closedDates: st.closed }) : null);
const myGear = () => ({ ...gearFor(st.progress, st.courses), elmo: !!myStreak()?.helmet });
const anyPassed = () => Object.values(st.progress?.lessons || {}).some((l) => l?.passedAt);
// Peças da capivara para o Checklist e Meu Desenvolvimento (mesma leitura do cartão do Ponto).
export async function loadMyGear(employeeId) {
  await null; // o checklist é montado antes da Academia, no mesmo passo
  if (!employeeId || st.employeeId !== employeeId) return null;
  if (!st.progress || Date.now() - st.loadedAt > NUDGE_MAX_AGE) await loadAcademy();
  return st.employeeId === employeeId && st.progress ? myGear() : null;
}

export async function refreshAcademy(force = false) {
  const root = document.getElementById("employeeAcademy");
  if (!root || !st.employeeId) return;
  if (!force && st.progress && Date.now() - st.loadedAt < 60000) { render(); return; }
  if (!st.progress) root.innerHTML = '<p class="muted">Carregando…</p>';
  try {
    await loadAcademy();
    render();
  } catch (e) {
    console.error(e);
    root.innerHTML = '<div class="emp-card"><p class="form-error">Não foi possível abrir a Academia agora. Confira a internet e tente de novo.</p><button class="btn btn-dark emp-btn" type="button" data-ac-reload>Tentar de novo</button></div>';
  }
}

function render() {
  const root = document.getElementById("employeeAcademy");
  if (!root) return;
  if (!welcomeDone(st.progress)) {
    root.innerHTML = `<div class="emp-card academy-empty"><div class="ac-cover" aria-hidden="true">👋</div><b>Primeiro, as boas-vindas</b><p>Leia as Boas-vindas do Città e toque em "Concluir boas-vindas". Depois disso os cursos da Academia ficam liberados.</p><button type="button" class="btn btn-dark emp-btn" data-ac-welcome>Abrir boas-vindas</button></div>${dayCard()}`;
    return;
  }
  if (st.view === "home" && st.courses.length === 1) st.courseId = st.courses[0].id;
  const html = st.view === "lesson" ? lessonView() : st.view === "quiz" ? quizView() : st.view === "result" ? resultView() : st.view === "boss" ? bossView() : st.view === "map" ? mapView() : st.view === "duo" ? duoPickView() : st.view === "album" ? albumView() : st.view === "kitchen" ? kitchenView()
    : (st.view === "course" || st.courses.length === 1) && curCourse() ? courseView() : homeView();
  root.innerHTML = html;
  halfWatch?.disconnect();
  if (st.view === "lesson") { startVideo(); watchHalfway(); } else st.cheered = null;
  if (st.view === "boss") startBattle(); else if (st.view === "map") startMap(); else if (st.view === "album") startAlbum(); else if (st.view === "kitchen") startKitchen(); else paintBossCard();
  window.scrollTo?.(0, 0);
}

function courseCard(c, { link = false } = {}) {
  const s = courseSummary(c, st.progress);
  return `<${link ? `button type="button" data-ac-course="${esc(c.id)}"` : "div"} class="emp-card ac-course${link ? " is-link" : ""}">
      <div class="ac-cover" aria-hidden="true">${esc(c.emoji || "🎓")}</div>
      <small class="ac-eyebrow">CURSO</small>
      <h3>${esc(c.title)}</h3>
      ${c.subtitle ? `<p>${esc(c.subtitle)}</p>` : ""}
      <div class="ac-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${s.pct}"><i style="width:${s.pct}%"></i></div>
      <small class="ac-progress-text">${s.complete ? "✓ Curso concluído" : `${s.done} de ${s.total} aulas`} · ${s.xp} de ${s.totalXp} XP</small>
    </${link ? "button" : "div"}>`;
}
function badgesCard() {
  const earned = earnedBadges(st.courses, st.progress);
  return `<div class="emp-card ac-badges"><h3>Conquistas</h3>
      <div class="ck-medals">${badgeList(st.courses).map((b) => `<div class="ck-medal${earned.has(b.id) ? "" : " is-locked"}"><span>${esc(b.emoji)}</span><b>${esc(b.label)}</b><small>${earned.has(b.id) ? "conquistada" : esc(b.hint)}</small></div>`).join("")}</div>
    </div>`;
}
const myCapy = (size) => capivaraSVG(levelFor(st.force).level, { size, title: "Sua capivara", gear: myGear() });
function streakCard() {
  const s = myStreak();
  if (!s) return "";
  const n = Math.min(s.count, STREAK.helmet);
  return `<div class="emp-card ac-streak${s.count ? " is-lit" : ""}"><div class="ac-streak-top"><span class="ac-streak-fire" aria-hidden="true">🔥</span>
        <div><h3>Ofensiva${s.count ? `: ${weeksLabel(s.count)}` : ""}</h3><p>${streakText(s, { canTrain: anyPassed() })}</p></div></div>
      ${s.helmet ? "" : `<div class="ac-streak-goal"><div class="ac-streak-dots" role="img" aria-label="${n} de ${STREAK.helmet} semanas para o elmo">${Array.from({ length: STREAK.helmet }, (_, i) => `<i${i < n ? ' class="is-on"' : ""}></i>`).join("")}</div>${pecaSVG("elmo", { size: 44 })}<small>Com ${STREAK.helmet} semanas seguidas, sua capivara ganha o Elmo de Escorredor.</small></div>`}
    </div>`;
}
// A capivara entra pelo canto, fala e sai sozinha. Mora dentro da tela da Academia: trocar de tela tira ela dali.
let capyTimer = null;
function capySays(text) {
  const root = document.getElementById("employeeAcademy");
  if (!root) return;
  clearTimeout(capyTimer);
  root.querySelector(".ac-capy")?.remove();
  const el = document.createElement("div");
  el.className = "ac-capy"; el.setAttribute("role", "status");
  el.innerHTML = `${myCapy(112)}<button type="button" data-ac-capy></button>`;
  el.querySelector("button").textContent = text;
  root.append(el);
  capyTimer = setTimeout(() => el.remove(), 7000);
}
// No meio da aula, uma vez a cada vez que a pessoa abre a aula: metade do texto ou metade do vídeo, o que vier primeiro.
function cheerHalfway() {
  if (st.view !== "lesson" || st.cheered === st.lessonId) return;
  st.cheered = st.lessonId;
  const b = st.boss?.data;
  capySays(halfwayLine(b && !b.defeatedAt ? bossById(b.bossId) : null));
}
let halfWatch = null;
function watchHalfway() {
  const parts = document.querySelector("#employeeAcademy .ac-content")?.children || [], middle = parts[Math.floor(parts.length / 2)];
  if (!middle || parts.length < 4) return;
  halfWatch = new IntersectionObserver(([e]) => { if (e.isIntersecting) { halfWatch.disconnect(); cheerHalfway(); } }, { rootMargin: "0px 0px -45% 0px" });
  halfWatch.observe(middle);
}
function armorCard() {
  const gear = myGear();
  return `<div class="emp-card ac-armor"><h3>Armadura da capivara</h3>
      <div class="ck-medals">${PIECES.map((p) => `<div class="ck-medal${gear[p.id] ? "" : " is-locked"}"><span>${pecaSVG(p.id)}</span><b>${esc(p.name)}</b><small>${gear[p.id] ? "conquistada" : esc(p.how)}</small></div>`).join("")}</div>
    </div>`;
}
// --- Chefão da semana (jogo da equipe; regras em chefao-regras.mjs, batalha no servidor) ---
const bossDayKey = () => `rhCittaChefaoLutou:${st.employeeId}`;
function bossCard() {
  if (!st.boss) return "";
  const b = st.boss.data, info = b ? bossById(b.bossId) : null, left = daysLeft();
  const won = !!b?.defeatedAt, today = store(bossDayKey()) === battleDay();
  const canFight = Object.values(st.progress?.lessons || {}).some((l) => l?.passedAt);
  const pct = b ? Math.round((b.hp / b.maxHp) * 100) : 100;
  return `<div class="emp-card cf-card"><h3>Chefão da semana</h3>
      <div class="cf-card-row">${info ? `<canvas width="100" height="84" data-cf-boss="${esc(info.id)}" class="${won ? "is-out" : ""}" aria-hidden="true"></canvas>` : ""}
        <div><b>${won ? `${esc(info.name)}: derrota total!` : info ? esc(info.name) : "Um novo chefão chegou"}</b>
          ${b && !won ? `<div class="ac-progress" role="progressbar" aria-label="Vida do chefão" aria-valuemin="0" aria-valuemax="${b.maxHp}" aria-valuenow="${b.hp}"><i style="width:${pct}%"></i></div><small>Vida: ${b.hp} de ${b.maxHp}</small>` : ""}
          <small>${won ? "A equipe venceu. Segunda-feira chega outro." : `A equipe luta junta. Ele vai embora ${left === 1 ? "hoje à noite" : left === 2 ? "amanhã à noite" : "domingo à noite"}.`}</small></div></div>
      ${won ? "" : !canFight ? '<p class="emp-hint">Passe na sua primeira aula para entrar na batalha.</p>'
        : today ? '<p class="emp-hint">Você já lutou hoje. Amanhã tem mais!</p>'
        : '<button type="button" class="btn btn-dark emp-btn" data-ac-boss>Enfrentar o chefão</button>'}
      ${st.phases ? '<button type="button" class="btn btn-light emp-btn" data-ac-map>Abrir o mapa de fases</button>' : ""}
    </div>`;
}
// Treino: vencer liga o XP turbinado (o bônus é somado no servidor).
function trainingCard() {
  if (!st.phases || !Object.values(st.progress?.lessons || {}).some((l) => l?.passedAt)) return "";
  const left = boostHoursLeft(st.phases.boosts);
  return `<div class="emp-card cf-train${left ? " is-on" : ""}"><h3>${left ? `🔥 XP turbinado por mais ${left} h` : "Treino da capivara"}</h3>
      <p class="emp-hint">${left ? `Suas tarefas e aulas valem ${BOOST.percent}% a mais. Vencer outro treino volta o prazo para ${BOOST.hours} horas.` : `Ache a Baratinha na cozinha e vença em 3 perguntas. Suas tarefas e aulas valem ${BOOST.percent}% a mais de XP por ${BOOST.hours} horas.`}</p>
      <button type="button" class="btn btn-dark emp-btn" data-ac-kitchen>Entrar na cozinha</button>
      <button type="button" class="btn btn-light emp-btn" data-ac-train>${left ? "Treinar de novo, sem passear" : "Treinar direto"}</button></div>`;
}
// --- Dupla: convite, prazo e golpe em dupla (quem decide é o servidor, functions/chefao-dupla.mjs) ---
function duoCard() {
  if (!st.boss || !st.phases || st.boss.data?.defeatedAt) return "";
  const d = st.phases.duo, state = duoState(d), name = esc(d?.withName || ""), busy = st.duoBusy ? " disabled" : "";
  const passed = Object.values(st.progress?.lessons || {}).some((l) => l?.passedAt);
  const btn = (act, label, main) => `<button type="button" class="btn ${main ? "btn-dark" : "btn-light"} emp-btn" data-ac-duo="${act}"${busy}>${label}</button>`;
  const part = (done, who) => `<li class="${done ? "is-done" : ""}"><span aria-hidden="true">${done ? "✓" : "○"}</span> ${who} ${done ? "já lutou" : "ainda não lutou"}</li>`;
  const invite = btn("escolher", "Convidar um colega");
  const body = state === "enviado" ? `<p>Convite enviado para <b>${name}</b>. Vale por mais ${hoursLeft(d.until)} h.</p>${btn("cancelar", "Cancelar convite")}`
    : state === "recebido" ? `<p><b>${name}</b> chamou você para enfrentar o chefão. Aceitando, vocês têm até ${DUO.hours} horas para cada um fazer a sua batalha.</p>${btn("aceitar", "Aceitar", true)}${btn("recusar", "Agora não")}`
    : state === "ativa" ? `<p>Você e <b>${name}</b>: vocês têm mais <b>${hoursLeft(d.until)} h</b> para os dois lutarem e soltar o golpe em dupla.</p><ul class="cf-duo">${part(d.mine != null, "Você")}${part(d.theirs != null, name)}</ul>${passed ? "" : '<p>Passe na sua primeira aula para poder lutar.</p>'}`
    : state === "feita" ? `<p>💥 Golpe em dupla! Você e <b>${name}</b> tiraram mais ${d.total} de vida do chefão. Semana que vem tem outra.</p>`
    : state === "vencida" ? `<p>O prazo da dupla com <b>${name}</b> acabou. O que cada um já tirou do chefão continua valendo.</p>${invite}`
    : state === "recusado" ? `<p><b>${name}</b> não pode agora. Que tal chamar outra pessoa?</p>${invite}`
    : `<p>Chame um colega. Quando os dois lutarem dentro de ${DUO.hours} horas, os golpes batem de novo, juntos.</p>${invite}`;
  return `<div class="emp-card cf-train cf-duo-card" id="acDuo"><h3>Dupla contra o chefão</h3>${body}${st.duoError ? `<p class="form-error" role="alert">${esc(st.duoError)}</p>` : ""}</div>`;
}
function duoPickView() {
  const list = st.colegas;
  return `<button type="button" class="ac-back" data-ac-home>‹ Voltar</button><div class="emp-card cf-train"><h3>Quem você quer chamar?</h3>
    ${st.duoError ? `<p class="form-error" role="alert">${esc(st.duoError)}</p>` : ""}
    ${!list ? (st.duoError ? "" : '<p class="muted">Carregando…</p>') : !list.length ? '<p>Nenhum colega usa a Academia ainda.</p>'
      : `<div class="cf-pals">${list.map((c) => `<button type="button" class="btn btn-light" data-ac-pal="${esc(c.id)}"${c.busy || st.duoBusy ? " disabled" : ""}>${esc(c.name)}${c.busy ? "<small>já tem dupla ou convite</small>" : ""}</button>`).join("")}</div>`}</div>`;
}
async function duoAction(body) {
  if (st.duoBusy) return;
  st.duoBusy = true; st.duoError = "";
  const y = window.scrollY, paint = () => { render(); if (st.view === "home" || st.view === "course") window.scrollTo?.(0, y); };
  paint();
  try {
    const { data } = await lutarFn()(body);
    if (body.action === "colegas") st.colegas = data.colegas || [];
    else { st.phases = { ...st.phases, duo: data.duo }; if (st.view === "duo") st.view = "home"; }
  } catch (e) { console.warn("RH Città - dupla:", e); st.duoError = e?.details?.reason || e?.code === "functions/invalid-argument" ? e.message : "Não deu certo agora. Confira a internet e tente de novo."; }
  st.duoBusy = false; paint();
}
async function paintBossCard() {
  const cv = document.querySelector("canvas[data-cf-boss]");
  if (!cv) return;
  try { const art = await import("./chefao-arte.mjs?v=20261224-dia1"); cv.getContext("2d").drawImage(art.bossCanvas(cv.dataset.cfBoss), 0, 0); }
  catch (e) { console.warn("RH Città - desenho do chefão:", e); }
}
function bossView() { return '<button type="button" class="ac-back" ' + (st.phaseId ? "data-ac-map" : "data-ac-home") + '>‹ Sair da batalha</button><div id="acBattle" class="cf-game"><p class="muted">Preparando a batalha…</p></div>'; }
async function startBattle() {
  const host = document.getElementById("acBattle");
  try {
    const { mountBattle } = await import("./chefao.js?v=20261224-dia1");
    if (!host.isConnected) return;
    await mountBattle(host, {
      call: async (body) => (await lutarFn()(body)).data,
      lessonId: st.phaseId,
      training: st.training,
      elmo: myGear().elmo,
      onOver: () => { if (!st.phaseId && !st.training) store(bossDayKey(), battleDay()); },
      onExit: async () => {
        const trained = st.training, before = myStreak(), gear = myGear();
        st.view = st.phaseId ? "map" : "home"; st.phaseId = null;
        await refreshAcademy(true);
        const now = myStreak();
        if (trained && before && !before.done && now?.done) capySays(newPieces(gear, myGear()).length ? `${weeksLabel(now.count)}! O Elmo de Escorredor é seu.` : now.count > 1 ? `🔥 ${weeksLabel(now.count)}! Esta já está garantida.` : "🔥 Fogo aceso! Sua ofensiva começou.");
      },
    });
  } catch (e) { console.error(e); if (host?.isConnected) host.innerHTML = '<p class="form-error">Não foi possível abrir a batalha agora. Confira a internet e tente de novo.</p>'; }
}
// --- Cozinha: a capivara anda e encosta na Baratinha para treinar (cozinha.js); a batalha é a mesma do treino ---
const kitchenKey = () => `rhCittaAcademiaCozinha:${st.employeeId}`;
function kitchenView() { return '<button type="button" class="ac-back cz-sair" data-ac-home>‹ Sair da cozinha</button><div id="acKitchen"><p class="muted">Abrindo a cozinha…</p></div>'; }
async function startKitchen() {
  const host = document.getElementById("acKitchen");
  try {
    const [{ mountKitchen }, { mountBattle, loadPixelFont }] = await Promise.all([import("./cozinha.js?v=20261224-dia1"), import("./chefao.js?v=20261224-dia1")]);
    if (!host.isConnected) return;
    loadPixelFont();
    requestAnimationFrame(() => document.querySelector(".cz-sair")?.scrollIntoView({ block: "start" })); // sala e controles juntos na tela
    mountKitchen(host, {
      talked: !!store(kitchenKey()),
      onTalk: () => store(kitchenKey(), 1),
      fight: (arena) => new Promise((done) => {
        let won = false;
        const call = async (body) => { const { data } = await lutarFn()(body); won = !!data?.boss?.defeated; if (won) st.loadedAt = 0; return data; };
        mountBattle(arena, { call, training: true, back: "Voltar para a cozinha", elmo: myGear().elmo, onExit: () => done(won) }).catch((e) => { console.error(e); done(false); });
      }),
    });
  } catch (e) { console.error(e); if (host?.isConnected) host.innerHTML = '<p class="form-error">Não foi possível abrir a cozinha agora. Confira a internet e tente de novo.</p>'; }
}
// --- Capivara Città, "O primeiro dia" (primeiro-dia.js): aberto a todos, até antes da primeira aula ---
const dayKey = () => `rhCittaPrimeiroDia:${st.employeeId}`;
function dayCard() {
  const f = store(dayKey())?.f, done = f?.passo >= 12;
  return `<div class="emp-card cf-train"><h3>Capivara Città: o primeiro dia</h3>
      <p class="emp-hint">${done ? "★ Primeiro dia concluído! O boteco continua aberto, e a passagem da adega leva ao chefão da semana." : "Viva o primeiro dia da capivara no boteco: atenda, cuide da cozinha e ache a passagem que leva ao chefão da semana."}</p>
      <button type="button" class="btn btn-dark emp-btn" data-ac-day>${f ? (done ? "Entrar no boteco" : "Continuar o jogo") : "Jogar"}</button></div>`;
}
// O mesmo quadro do cartão do chefão, em uma palavra. "fora": a leitura falhou.
function bossState() {
  const b = st.boss?.data, quem = b ? bossById(b.bossId) : null;
  return { quem: quem ? `${quem.article.toLowerCase()} ${quem.name}` : "um novo chefão", estado: !st.boss ? "fora" : b?.defeatedAt ? "vencido" : !anyPassed() ? "aula" : store(bossDayKey()) === battleDay() ? "hoje" : "livre" };
}
const PIECE_COURSE = { capa: "curso-boas-praticas", escudo: "curso-boas-praticas", espada: "curso-vinhos" };
// Só o que a pessoa já vê no app dela: a meta coletiva (as regras recusam quem ainda não tem acesso) e o XP do próprio checklist.
let dayNews = null; // { id, at, data }: uma leitura a cada 30 minutos, no máximo
async function loadDayNews() {
  const id = st.employeeId;
  if (dayNews?.id === id && Date.now() - dayNews.at < NUDGE_MAX_AGE) return dayNews.data;
  const since = Date.now() - 7 * 86400000;
  const [meta, xp] = await Promise.all([
    getDoc(doc(db, "goal_public", nudgeDay().slice(0, 7))).then((s) => Number(s.data()?.percent) || 0).catch(() => 0),
    getDocs(query(collection(db, "gamificationEvents"), where("employeeId", "==", id), where("eventType", "==", "task_completed")))
      .then((s) => s.docs.map((d) => d.data()).filter((e) => e.status === "active" && (e.createdAt?.toMillis?.() || 0) >= since).reduce((sum, e) => sum + (Number(e.points) || 0), 0)).catch(() => 0),
  ]);
  const data = { meta, xp };
  dayNews = { id, at: Date.now(), data };
  return data;
}
let dayOpen = false;
async function openDay() {
  if (dayOpen) return;
  dayOpen = true;
  const root = document.getElementById("employeeAcademy"), gear = myGear(), key = dayKey();
  let fought = false;
  try {
    const { abrirPrimeiroDia } = await import("./primeiro-dia.js?v=20261224-dia1");
    if (!root.isConnected) { dayOpen = false; return; }
    abrirPrimeiroDia(root.parentElement, {
      nome: st.name,
      ler: () => store(key),
      guardar: (data) => store(key, data),
      pecas: PIECES.filter((p) => p.id !== "lendaria").map((p) => ({ ...p, tem: !!gear[p.id], curso: st.courses.some((c) => c.id === PIECE_COURSE[p.id]) ? PIECE_COURSE[p.id] : null })),
      chefao: bossState,
      treino: () => ({ estado: !st.phases ? "fora" : anyPassed() ? "livre" : "aula", horas: boostHoursLeft(st.phases?.boosts) }),
      novidades: loadDayNews,
      lutar: async (arena, treinando) => {
        fought = true;
        const { mountBattle } = await import("./chefao.js?v=20261224-dia1");
        let won = false;
        await new Promise((done) => {
          const call = async (body) => { const { data } = await lutarFn()(body); won = !!data?.boss?.defeated; if (won && !treinando) st.boss = { data: { ...st.boss?.data, bossId: data.boss.id || st.boss?.data?.bossId, defeatedAt: Date.now() } }; return data; };
          mountBattle(arena, { call, training: !!treinando, back: "Voltar para o boteco", elmo: gear.elmo, onOver: () => { if (!treinando) store(bossDayKey(), battleDay()); }, onExit: done }).catch((e) => { console.error(e); done(); });
        });
        // O servidor já ligou o bônus; aqui só a cozinheira precisa saber antes da próxima leitura.
        if (won && treinando) st.phases = { ...st.phases, boosts: addBoost(st.phases?.boosts) };
        return won;
      },
      onExit: (course) => {
        dayOpen = false;
        if (course) { st.courseId = course; st.view = "course"; }
        if (fought) refreshAcademy(true); else if (st.view === "home" || course) { const y = window.scrollY; render(); if (!course) window.scrollTo?.(0, y); }
      },
    });
  } catch (e) { dayOpen = false; console.error(e); alertDay(); }
}
function alertDay() { const b = document.querySelector("[data-ac-day]"); if (b && !b.nextElementSibling) b.insertAdjacentHTML("afterend", '<p class="form-error" role="alert">Não foi possível abrir o jogo agora. Confira a internet e tente de novo.</p>'); }
// --- Pragário: álbum das pragas derrotadas (lista e dicas em pragario.mjs) ---
function albumCard() {
  return st.phases ? `<div class="emp-card cf-train"><h3>Pragário</h3><p class="emp-hint">O álbum das pragas do Città. Cada uma que você derrota deixa uma dica.</p><button type="button" class="btn btn-light emp-btn" data-ac-album>Abrir o álbum</button></div>` : "";
}
function albumView() {
  const got = st.beaten && caught(st.phases, st.courses, st.beaten);
  const item = (p) => {
    const open = got?.has(p.id);
    return `<li class="${open ? "is-open" : ""}"><canvas width="100" height="84" data-pest="${p.id}" role="img" aria-label="${open ? esc(p.name) : "Praga ainda não derrotada"}"></canvas><div><b>${open ? esc(p.name) : "???"}</b><p>${esc(open ? p.tip : p.how)}</p></div></li>`;
  };
  const group = (title, kinds) => `<h3>${title}</h3><ul>${PESTS.filter((p) => kinds.includes(p.kind)).map(item).join("")}</ul>`;
  return `<button type="button" class="ac-back" data-ac-home>‹ Voltar</button>
    <div class="cf-album"><h2>Pragário</h2>${got ? `<p>Você derrotou <b>${got.size} de ${PESTS.length}</b> pragas.</p>${group("Chefões da semana", ["chefao"])}${group("Capangas das fases e do treino", ["capanga", "treino"])}` : '<p class="muted">Carregando…</p>'}</div>`;
}
// O chefão entra no álbum quando a pessoa ajudou e a equipe venceu: confere as semanas, da mais nova para a mais velha.
async function bossesBeaten() {
  const beaten = new Set();
  for (const [week, id] of helpedWeeks(st.phases)) {
    if (beaten.has(id)) continue;
    const snap = await getDoc(doc(db, BOSS, week));
    if (snap.exists() && snap.data().defeatedAt) beaten.add(id);
  }
  return [...beaten];
}
async function startAlbum() {
  const employeeId = st.employeeId;
  try {
    if (!st.beaten) {
      const beaten = await bossesBeaten();
      if (st.employeeId !== employeeId || st.view !== "album") return;
      st.beaten = beaten;
      return render();
    }
    const art = await import("./chefao-arte.mjs?v=20261224-dia1"), got = caught(st.phases, st.courses, st.beaten);
    for (const cv of document.querySelectorAll("canvas[data-pest]")) {
      const p = PESTS.find((x) => x.id === cv.dataset.pest);
      cv.getContext("2d").drawImage(art.bossCanvas(...p.art, got.has(p.id) ? undefined : "#cdbfae"), 0, 0);
    }
  } catch (e) { console.warn("RH Città - Pragário:", e); const box = document.querySelector(".cf-album"); if (box && !st.beaten) box.innerHTML = '<p class="form-error">Não foi possível abrir o álbum agora. Confira a internet e tente de novo.</p>'; }
}
// --- Mapa de fases: cada aula aprovada abre a batalha dela (desenho e caminhada em chefao-mapa.js) ---
function mapView() {
  return `<button type="button" class="ac-back" data-ac-home>‹ Voltar</button>
    <div class="emp-card cf-force"><b>Força da sua capivara: ${st.force}</b><small>É o seu XP. Jogar não gasta nada${powerBonus(st.force) ? `, e o seu nível já soma +${powerBonus(st.force)} em cada golpe` : ""}.</small></div>
    ${st.courses.map((c) => `<section class="cf-world"><h3>${esc(c.title)}</h3><div class="cf-map" data-cf-world="${esc(c.id)}"></div><div class="cf-phase" aria-live="polite"></div></section>`).join("")}`;
}
async function startMap() {
  try {
    const { mountWorld, mapPhases, startPhase } = await import("./chefao-mapa.js?v=20261224-dia1");
    st.courses.forEach((course, index) => {
      const host = document.querySelector(`[data-cf-world="${CSS.escape(course.id)}"]`);
      if (!host) return;
      const phases = mapPhases(lessonStates(course, st.progress), { ...st.phases, force: st.force });
      const at = Math.min(st.mapAt[course.id] ?? startPhase(phases), phases.length - 1);
      const show = (i) => { st.mapAt[course.id] = i; host.nextElementSibling.innerHTML = phaseCard(phases[i]); };
      mountWorld(host, { course, index, phases, gear: myGear(), at, onPick: show });
      show(at);
    });
  } catch (e) { console.error(e); const box = document.querySelector(".cf-phase"); if (box) box.innerHTML = '<p class="form-error">Não foi possível abrir o mapa agora. Confira a internet e tente de novo.</p>'; }
}
function nextLessonButton(kind = "btn-dark") {
  const n = nextLesson(st.courses, st.progress);
  return n ? `<button type="button" class="btn ${kind} emp-btn" data-ac-lesson-from="${esc(n.lesson.id)}">Próxima aula: ${esc(n.lesson.title)} (+${n.lesson.xp} XP)</button>` : "";
}
// Falta pouco? A dupla soma as forças. O servidor confere; a força do colega não aparece.
function duoHelpButton(id, need) {
  if (need - st.force > DUO.help) return "";
  if (duoHelps(st.phases?.duo, need, st.force)) return `<button type="button" class="btn btn-dark emp-btn" data-ac-phase="${id}">Juntar forças com ${esc(st.phases.duo.withName)}</button>`;
  return duoState(st.phases?.duo) === "ativa" || st.boss?.data?.defeatedAt ? "" : "<p>Falta pouco! Com uma dupla contra o chefão da semana, vocês somam as forças aqui também.</p>";
}
function phaseCard({ lesson, number, state, need }) {
  const id = esc(lesson.id), fight = (label) => `<button type="button" class="btn btn-dark emp-btn" data-ac-phase="${id}">${label}</button>`;
  return `<b>Fase ${number}: ${esc(lesson.title)}</b>${state === "won" ? `<p>★ Fase conquistada!</p>${fight("Batalhar de novo")}`
    : state === "open" ? `<p>Aula concluída. O capanga espera por você.</p>${fight("Batalhar")}`
    : state === "weak" ? `<p>Sua capivara ainda não tem força para este capanga.</p><div class="ac-progress" role="progressbar" aria-label="Força" aria-valuemin="0" aria-valuemax="${need}" aria-valuenow="${st.force}"><i style="width:${Math.round((st.force / need) * 100)}%"></i></div><p>Força ${st.force} de ${need}. <b>Faltam ${need - st.force} XP.</b> O checklist, a pontualidade e as aulas dão XP.</p>${duoHelpButton(id, need)}${nextLessonButton(duoHelps(st.phases?.duo, need, st.force) ? "btn-light" : "btn-dark")}`
    : state === "next" ? `<p>Conclua a aula para abrir esta batalha.</p><button type="button" class="btn btn-dark emp-btn" data-ac-lesson-from="${id}">Ver a aula</button>`
    : "<p>Fechada. Conclua a aula anterior primeiro.</p>"}`;
}
function academyHelp() {
  return help("Como funciona a Academia", [
    "Assista ao vídeo (quando a aula tiver), leia a aula e faça a avaliação de 5 perguntas.",
    `Para passar, acerte ${ACADEMY_RULES.passPct}% (4 de 5). São ${ACADEMY_RULES.maxAttempts} tentativas; depois disso a aula dá uma pausa de ${ACADEMY_RULES.cooldownHours} h para você revisar com calma.`,
    "Cada aula aprovada dá XP uma vez só, no mesmo XP da sua capivara (Meu Desenvolvimento).",
    rewardAmount(st.settings) ? `Cada aula aprovada também vale ${brl(rewardAmount(st.settings))}, uma vez por aula. O valor entra nos seus Ganhos e é pago junto com as diárias.` : "Por enquanto a Academia vale XP e conquistas.",
    "A correção é feita pelo sistema do Città, não pelo celular.",
    "O primeiro dia: jogo aberto a todos, com treino de atendimento e higiene. Os pontos são só do jogo e o progresso fica neste celular. A escala que toca lá dentro é de faz de conta.",
    st.boss ? "Chefão da semana: uma batalha por dia, fora do ponto, com perguntas das aulas em que você já passou. É só jogo: não dá nem tira XP." : "",
    st.phases ? `Dupla: convide um colega para o chefão da semana. Se os dois lutarem em até ${DUO.hours} horas, sai o golpe em dupla. Passou do prazo, só o golpe em dupla se perde.` : "",
    st.phases ? "Pragário: capangas entram no álbum quando você vence a fase. O chefão entra quando você acerta pelo menos um golpe na semana e a equipe derrota ele." : "",
    st.phases ? `Treino: vencendo, as tarefas e aulas que você fizer nas próximas ${BOOST.hours} horas valem ${BOOST.percent}% a mais de XP. Treinar de novo reinicia o prazo, mas não soma outro bônus.` : "",
    st.phases ? `Ofensiva: conta as semanas seguidas, de segunda a domingo, em que você passou em uma aula ou venceu um treino. Semana com ${STREAK.closedDays} dias ou mais sem expediente não quebra a sequência. O elmo de ${STREAK.helmet} semanas é seu para sempre.` : "",
    "XP é reconhecimento: não muda pagamento, diária, taxa de serviço, bônus nem presença.",
  ].filter(Boolean));
}
// Recompensa visível logo na entrada (Ronan, 15/12: "o colaborador sabe que será remunerado?").
function moneyBanner() {
  const v = rewardAmount(st.settings);
  return v ? `<div class="emp-card ac-money-banner">💰 <span>Cada aula aprovada vale <b>${brl(v)}</b> nos seus Ganhos, pago junto com as diárias. Uma vez por aula.</span></div>` : "";
}
function homeView() {
  if (!st.courses.length) return `<div class="emp-card academy-empty"><div class="ac-cover" aria-hidden="true">🎓</div><b>Em breve</b><p>Ainda não há cursos publicados. Quando o RH publicar, eles aparecem aqui.</p></div>${dayCard()}`;
  return `${moneyBanner()}${streakCard()}${dayCard()}${bossCard()}${duoCard()}${trainingCard()}${albumCard()}${st.courses.map((c) => courseCard(c, { link: true })).join("")}${armorCard()}${badgesCard()}${academyHelp()}`;
}
function courseView() {
  const c = curCourse();
  const s = courseSummary(c, st.progress);
  return `
    ${st.courses.length > 1 ? '<button type="button" class="ac-back" data-ac-home>‹ Cursos</button>' : moneyBanner()}
    ${courseCard(c)}
    <ol class="ac-lessons">${s.rows.map((r, i) => `
      <li><button type="button" class="ac-lesson is-${r.state}" data-ac-open="${esc(r.lesson.id)}" ${r.state === "locked" ? "disabled" : ""}>
        <span class="ac-num">${r.passed ? "✓" : r.state === "locked" ? "🔒" : i + 1}</span>
        <span class="ac-lesson-main"><b>${esc(r.lesson.title)}</b>
          <small>${r.state === "passed" ? `Aprovada · nota ${r.best}% · +${r.xp} XP${Number(st.results?.lessons?.[r.lesson.id]?.money) > 0 ? ` · +${brl(st.results.lessons[r.lesson.id].money)}` : ""}` : r.state === "locked" ? `Libera depois da aula anterior${rewardAmount(st.settings) ? ` · vale ${brl(rewardAmount(st.settings))}` : ""}` : r.state === "paused" ? `Pausa até ${esc(untilLabel(r.status.lockedUntil))}` : `${r.lesson.video?.id ? "▶ Vídeo + " : ""}${r.lesson.minutes || 5} min · vale ${r.lesson.xp} XP${rewardAmount(st.settings) ? ` + ${brl(rewardAmount(st.settings))}` : ""}`}</small></span>
        <span class="ac-go" aria-hidden="true">›</span>
      </button></li>`).join("")}
    </ol>
    ${st.courses.length === 1 ? streakCard() + dayCard() + bossCard() + duoCard() + trainingCard() + albumCard() + armorCard() + badgesCard() + academyHelp() : ""}`;
}

function lessonView() {
  const c = curCourse(), lesson = curLesson();
  const row = c && lessonStates(c, st.progress).find((r) => r.lesson.id === st.lessonId);
  if (!lesson || !row) { st.view = "course"; return curCourse() ? courseView() : homeView(); }
  const watched = store(watchKey(lesson.id)) || { s: [], d: 0 };
  const pct = watchedPct(watched.s, watched.d);
  const canQuiz = row.videoDone && row.state === "open";
  return `
    <button type="button" class="ac-back" data-ac-back-course>‹ Voltar</button>
    <div class="emp-card ac-lesson-card">
      <small class="ac-eyebrow">AULA ${c.lessons.indexOf(lesson) + 1} DE ${c.lessons.length}</small>
      <h3>${esc(lesson.title)}</h3>
      ${lessonBody(lesson, { pct, videoDone: row.videoDone })}
    </div>
    <div class="ac-actions">
      ${row.state === "passed" ? `<p class="ac-ok">✓ Você já foi aprovado(a) nesta aula (nota ${row.best}%).</p>`
        : row.state === "paused" ? `<p class="ac-warn">Você usou as ${ACADEMY_RULES.maxAttempts} tentativas. A avaliação volta ${esc(untilLabel(row.status.lockedUntil))}. Aproveite para revisar a aula.</p>`
        : `<button type="button" class="btn btn-dark emp-btn" data-ac-quiz ${canQuiz ? "" : "disabled"}>Fazer avaliação (${Math.min(ACADEMY_RULES.questionsPerAttempt, lesson.questions?.length || 0)} perguntas)</button>
           <small class="emp-hint">${canQuiz ? `${row.status.attemptsLeft} de ${ACADEMY_RULES.maxAttempts} tentativas · vale ${lesson.xp} XP${rewardAmount(st.settings) ? " + " + brl(rewardAmount(st.settings)) : ""}` : "Assista ao vídeo para liberar a avaliação."}</small>`}
    </div>`;
}

function quizMarkup(lesson, attempt, { preview = false } = {}) {
  const byId = Object.fromEntries((lesson.questions || []).map((q) => [q.id, q]));
  return attempt.questionIds.map((id, i) => {
    const q = byId[id];
    return `<fieldset class="emp-card ac-q"><legend><span>${i + 1}</span>${esc(q.text)}</legend>
      ${(attempt.optionOrder[id] || [0, 1, 2, 3]).map((oi) => preview
        ? `<div class="ac-opt${oi === q.correct ? " is-right" : ""}"><span>${esc(q.options[oi])}</span>${oi === q.correct ? "<b>✓ certa</b>" : ""}</div>`
        : `<label class="ac-opt"><input type="radio" name="${esc(id)}" value="${oi}" ${String(attempt.answers[id]) === String(oi) ? "checked" : ""}><span>${esc(q.options[oi])}</span></label>`).join("")}
      ${preview && q.hint ? `<small class="ac-q-hint">Dica se errar: ${esc(q.hint)}</small>` : ""}
    </fieldset>`;
  }).join("");
}
function quizView() {
  const a = st.attempt, lesson = curLesson();
  if (!a || !lesson) { st.view = "lesson"; return lessonView(); }
  const all = a.questionIds.every((id) => a.answers[id] !== undefined);
  return `
    <button type="button" class="ac-back" data-ac-lesson>‹ Voltar para a aula</button>
    <div class="emp-card"><small class="ac-eyebrow">AVALIAÇÃO</small><h3>${esc(lesson.title)}</h3>
      <p class="muted">Acerte ${ACADEMY_RULES.passPct}% para passar. Suas respostas ficam guardadas no celular até você enviar.</p></div>
    <form id="acQuiz" class="ac-quiz">${quizMarkup(lesson, a)}
      <p class="form-error" id="acQuizError" role="alert"></p>
      <button type="submit" class="btn btn-dark emp-btn" data-ac-send ${all && !st.saving ? "" : "disabled"}>${st.saving ? "Enviando…" : "Enviar respostas"}</button>
    </form>`;
}

function resultView() {
  const r = st.result, c = curCourse(), lesson = curLesson();
  if (!r || !c || !lesson) { st.view = "course"; return curCourse() ? courseView() : homeView(); }
  const row = lessonStates(c, st.progress).find((x) => x.lesson.id === r.lessonId);
  const next = c.lessons[c.lessons.indexOf(lesson) + 1];
  const badges = badgeList(st.courses), streak = myStreak();
  if (r.grade.passed) {
    return `<div class="emp-card ac-result is-pass">
      <div class="ac-result-capy">${myCapy(136)}</div>
      <h3>Aprovado(a)!</h3>
      <p class="ac-capy-line">${esc(r.line)}</p>
      <p>Você acertou <b>${r.grade.correct} de ${r.grade.total}</b> (${r.grade.scorePct}%).</p>
      ${r.xpGiven ? `<p class="ac-xp">+${r.xpGiven} XP para a sua capivara</p>` : ""}
      ${r.money ? `<p class="ac-xp ac-money-won">+${brl(r.money)} nos seus Ganhos</p>` : ""}
      ${streak ? `<p class="ac-streak-won">🔥 <b>${streak.count > 1 ? `${weeksLabel(streak.count)}!` : "Sua ofensiva começou!"}</b>${streak.helmet ? "" : `<small>${streak.count >= STREAK.helmet - 1 ? "Falta 1 semana" : `Faltam ${STREAK.helmet - streak.count} semanas`} para o Elmo de Escorredor</small>`}</p>` : ""}
      ${(r.newPieces || []).map((p) => `<div class="ac-new-piece">${pecaSVG(p.id, { size: 96 })}<p>${p.id === "lendaria" ? "Armadura completa! Sua capivara virou" : "Sua capivara ganhou uma peça:"} <b>${esc(p.name)}</b></p></div>`).join("")}
      ${(r.newBadges || []).map((id) => { const b = badges.find((x) => x.id === id); return b ? `<p class="ac-new-badge">${esc(b.emoji)} Nova conquista: <b>${esc(b.label)}</b></p>` : ""; }).join("")}
      ${next ? `<button type="button" class="btn btn-dark emp-btn" data-ac-open="${esc(next.id)}">Próxima aula: ${esc(next.title)}</button>` : ""}
      <button type="button" class="text-button" data-ac-back-course>Ver o curso</button>
    </div>`;
  }
  const paused = row?.status.lockedUntil;
  return `<div class="emp-card ac-result is-fail">
    <div class="ac-result-capy">${myCapy(120)}</div>
    <h3>Quase lá</h3>
    <p class="ac-capy-line">${esc(r.line)}</p>
    <p>Você acertou <b>${r.grade.correct} de ${r.grade.total}</b> (${r.grade.scorePct}%). Para passar são ${ACADEMY_RULES.passPct}%.</p>
    ${r.grade.reviewHints.length ? `<div class="ac-hints"><b>Vale revisar:</b><ul>${r.grade.reviewHints.map((h) => `<li>${esc(h)}</li>`).join("")}</ul></div>` : ""}
    <p class="muted">${paused ? `As ${ACADEMY_RULES.maxAttempts} tentativas acabaram. A avaliação volta ${esc(untilLabel(paused))}.` : `Restam ${row?.status.attemptsLeft ?? 0} tentativa(s). As perguntas mudam a cada tentativa.`}</p>
    <button type="button" class="btn btn-dark emp-btn" data-ac-open="${esc(r.lessonId)}">Revisar a aula</button>
  </div>`;
}

// --- Vídeo (YouTube IFrame API): conta só os segundos realmente assistidos ---
let ytPromise = null, ytTimer = null;
function loadYouTube(timeoutMs = 8000) {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  ytPromise ||= new Promise((resolve, reject) => {
    const t = setTimeout(() => { ytPromise = null; reject(new Error("tempo esgotado")); }, timeoutMs);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { clearTimeout(t); prev?.(); resolve(window.YT); };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    s.onerror = () => { clearTimeout(t); ytPromise = null; reject(new Error("bloqueado")); };
    document.head.appendChild(s);
  });
  return ytPromise;
}
function startVideo() {
  if (ytTimer) { clearInterval(ytTimer); ytTimer = null; }
  const lesson = curLesson();
  const host = document.getElementById("acPlayer");
  if (!lesson?.video?.id || !host) return;
  const lid = lesson.id, min = lesson.video.minWatchPct ?? 80;
  loadYouTube().then(() => {
    if (!document.body.contains(host)) return;
    const target = document.createElement("div");
    host.replaceChildren(target);
    let player = null, pending = [];
    const flush = () => {
      if (!player?.getDuration) return;
      const d = player.getDuration() || 0;
      const w = store(watchKey(lid)) || { s: [], d: 0 };
      const merged = { s: mergeWatched(w.s, pending, d), d: d || w.d };
      pending = [];
      store(watchKey(lid), merged);
      const pct = watchedPct(merged.s, merged.d);
      const el = document.querySelector("[data-ac-pct]");
      if (el) { el.textContent = String(pct); el.closest(".ac-watch")?.querySelector(".ac-progress i")?.setAttribute("style", `width:${pct}%`); }
      if (pct >= 50 && pct < min) cheerHalfway();
      if (pct >= min) markVideoDone(lid, "player");
      else saveWatch(lid, pct);
    };
    ytTimer = setInterval(() => {
      if (!document.body.contains(host)) { clearInterval(ytTimer); ytTimer = null; flush(); return; }
      if (player?.getPlayerState?.() === 1) { pending.push(Math.floor(player.getCurrentTime())); if (pending.length >= 5) flush(); }
    }, 1000);
    player = new window.YT.Player(target, {
      videoId: lesson.video.id,
      host: "https://www.youtube-nocookie.com",
      playerVars: { rel: 0, playsinline: 1, modestbranding: 1 },
      events: {
        onStateChange: (e) => { if (e.data === 0 || e.data === 2) flush(); },
        onError: () => { clearInterval(ytTimer); ytTimer = null; videoFallback(host, lesson); },
      },
    });
  }).catch(() => videoFallback(host, lesson));
}
// Sem player (internet fraca ou bloqueio): abre no YouTube e a pessoa confirma que assistiu.
function videoFallback(host, lesson) {
  if (!document.body.contains(host)) return;
  const done = !!st.progress?.lessons?.[lesson.id]?.videoDoneAt;
  host.innerHTML = `<div class="ac-video-fallback"><p>Não deu para tocar o vídeo aqui.</p>
    <a class="btn btn-light emp-btn" href="${esc(lesson.video.url || "https://www.youtube.com/watch?v=" + lesson.video.id)}" target="_blank" rel="noopener">▶ Abrir no YouTube</a>
    ${done ? "" : '<button type="button" class="text-button" data-ac-declare>Já assisti ao vídeo inteiro</button>'}</div>`;
}
// Grava "abriu a aula" e o andamento do vídeo (a cada 10%) para o RH ver quem está no meio da aula.
let watchSaving = false;
async function saveWatch(lid, pct = 0) {
  if (watchSaving || st.saving || !st.employeeId || !shouldSaveWatch(st.rawProgress?.lessons?.[lid], pct)) return;
  watchSaving = true;
  try {
    await runTransaction(db, async (tx) => {
      const ref = doc(db, PROGRESS, st.employeeId);
      const cur = await tx.get(ref);
      const merged = progressAfterWatch(cur.exists() ? cur.data() : { lessons: {} }, st.employeeId, lid, pct);
      tx.set(ref, { ...merged, updatedAt: serverTimestamp() });
      st.rawProgress = merged;
      st.progress = mergeProgress(merged, st.results);
    });
  } catch (e) { console.warn("RH Città - andamento da aula:", e?.code || e); }
  finally { watchSaving = false; }
}
async function markVideoDone(lid, mode) {
  if (st.progress?.lessons?.[lid]?.videoDoneAt || st.saving) return;
  st.saving = true;
  try {
    const at = Date.now();
    await runTransaction(db, async (tx) => {
      const ref = doc(db, PROGRESS, st.employeeId);
      const cur = await tx.get(ref);
      const merged = progressAfterVideo(cur.exists() ? cur.data() : { lessons: {} }, st.employeeId, lid, mode, at);
      tx.set(ref, { ...merged, updatedAt: serverTimestamp() });
      st.rawProgress = merged;
      st.progress = mergeProgress(merged, st.results);
    });
    const w = document.getElementById("acWatch");
    if (w) w.textContent = "✓ Vídeo assistido";
    const btn = document.querySelector("[data-ac-quiz]");
    if (btn) {
      btn.disabled = false;
      const row = lessonStates(curCourse(), st.progress).find((r) => r.lesson.id === lid);
      const hint = btn.nextElementSibling;
      if (hint && row) hint.textContent = `${row.status.attemptsLeft} de ${ACADEMY_RULES.maxAttempts} tentativas · vale ${row.lesson.xp} XP`;
    }
    document.querySelector("[data-ac-declare]")?.remove();
  } catch (e) { console.warn("RH Città - Academia: vídeo não registrado", e); }
  finally { st.saving = false; }
}

// --- Avaliação ---
function openQuiz() {
  const lesson = curLesson();
  if (!lesson) return;
  const p = st.progress?.lessons?.[lesson.id] || {};
  const saved = store(attemptKey(lesson.id));
  st.attempt = attemptStillValid(saved, lesson) ? saved : newAttempt(lesson, p.attempts || []);
  store(attemptKey(lesson.id), st.attempt);
  st.view = "quiz";
  render();
}
async function submitQuiz() {
  const a = st.attempt, lesson = curLesson(), c = curCourse();
  if (!a || !lesson || !c || st.saving || !a.questionIds.every((id) => a.answers[id] !== undefined)) return;
  const row = lessonStates(c, st.progress).find((r) => r.lesson.id === a.lessonId);
  if (!row || row.state !== "open") { st.view = "lesson"; render(); return; }
  const before = earnedBadges(st.courses, st.progress), gearBefore = myGear();
  st.saving = true; render();
  let res;
  try {
    // A nota sai do servidor (o gabarito não está no celular).
    res = (await corrigirFn()({ lessonId: a.lessonId, questionIds: a.questionIds, answers: a.answers, startedAt: a.startedAt })).data || {};
  } catch (e) {
    console.error(e);
    st.saving = false;
    const code = String(e?.code || "").replace("functions/", "");
    if (code === "resource-exhausted" || code === "failed-precondition") { store(attemptKey(a.lessonId), null); st.attempt = null; await refreshAcademy(true); st.view = "lesson"; render(); return; }
    render();
    const err = document.getElementById("acQuizError");
    if (err) err.textContent = code === "invalid-argument" ? "Responda todas as perguntas e envie de novo." : "Não foi possível enviar agora (internet?). Suas respostas continuam aqui: toque em Enviar de novo.";
    return;
  }
  store(attemptKey(a.lessonId), null);
  // Atualiza o resultado com o que o servidor gravou.
  try { const r = await getDoc(doc(db, RESULTS, st.employeeId)); if (r.exists()) st.results = r.data(); } catch (e) { console.warn(e); }
  if (res.record && !st.results?.lessons?.[a.lessonId]?.attempts?.some((x) => x.submittedAt === res.record.submittedAt)) {
    const cur = st.results?.lessons?.[a.lessonId] || {};
    st.results = { ...(st.results || {}), lessons: { ...(st.results?.lessons || {}), [a.lessonId]: { ...cur, attempts: [...(cur.attempts || []), res.record], ...(res.passed ? { passedAt: res.record.submittedAt } : {}) } } };
  }
  st.progress = mergeProgress(st.rawProgress, st.results);
  const after = earnedBadges(st.courses, st.progress);
  const grade = { passed: !!res.passed, correct: res.correct ?? 0, total: res.total ?? a.questionIds.length, scorePct: res.scorePct ?? 0, reviewHints: res.reviewHints || [] };
  st.result = { lessonId: a.lessonId, grade, xpGiven: res.xpGiven || 0, money: res.money || 0, newBadges: [...after].filter((id) => !before.has(id)), newPieces: newPieces(gearBefore, myGear()), line: grade.passed ? passLine(grade.correct === grade.total) : failLine() };
  st.attempt = null; st.view = "result";
  st.saving = false; render();
  if (grade.passed) playPlim("conquista");
}

function onClick(event) {
  const t = event.target;
  if (t.closest("[data-ac-welcome]")) { st.openWelcome?.(); return; }
  if (t.closest("[data-ac-capy]")) { t.closest(".ac-capy").remove(); return; }
  if (t.closest("[data-ac-reload]")) return refreshAcademy(true);
  const course = t.closest("[data-ac-course]");
  if (course) { st.courseId = course.dataset.acCourse; st.view = "course"; return render(); }
  const open = t.closest("[data-ac-open]");
  if (open) { st.lessonId = open.dataset.acOpen; st.view = "lesson"; render(); saveWatch(st.lessonId, 0); return; }
  if (t.closest("[data-ac-boss]")) { st.phaseId = null; st.training = false; st.view = "boss"; return render(); }
  if (t.closest("[data-ac-map]")) { st.phaseId = null; st.training = false; st.view = "map"; return render(); }
  if (t.closest("[data-ac-day]")) return openDay();
  if (t.closest("[data-ac-kitchen]")) { st.view = "kitchen"; return render(); }
  if (t.closest("[data-ac-train]")) { st.phaseId = null; st.training = true; st.view = "boss"; return render(); }
  const phase = t.closest("[data-ac-phase]");
  if (phase) { st.phaseId = phase.dataset.acPhase; st.training = false; st.view = "boss"; return render(); }
  const from = t.closest("[data-ac-lesson-from]");
  if (from) { st.lessonId = from.dataset.acLessonFrom; st.courseId = curLesson()?.courseId || st.courseId; st.view = "lesson"; render(); saveWatch(st.lessonId, 0); return; }
  const duo = t.closest("[data-ac-duo]")?.dataset.acDuo;
  if (duo === "escolher") { st.view = "duo"; st.colegas = null; return duoAction({ action: "colegas" }); }
  if (duo) return duoAction({ action: duo });
  const pal = t.closest("[data-ac-pal]");
  if (pal) return duoAction({ action: "convidar", colega: pal.dataset.acPal });
  if (t.closest("[data-ac-album]")) { st.view = "album"; st.beaten = null; return render(); }
  if (t.closest("[data-ac-home]")) { st.duoError = ""; const stale = st.view === "kitchen" && !st.loadedAt; st.view = "home"; st.courseId = null; st.result = null; return stale ? refreshAcademy(true) : render(); }
  if (t.closest("[data-ac-back-course]")) { st.view = "course"; st.result = null; return render(); }
  if (t.closest("[data-ac-lesson]")) { st.view = "lesson"; return render(); }
  if (t.closest("[data-ac-quiz]")) return openQuiz();
  if (t.closest("[data-ac-declare]")) return markVideoDone(st.lessonId, "declarado");
}
function onChange(event) {
  const t = event.target;
  if (st.view !== "quiz" || !st.attempt || t.type !== "radio") return;
  const first = st.attempt.answers[t.name] === undefined;
  st.attempt.answers[t.name] = Number(t.value);
  store(attemptKey(st.attempt.lessonId), st.attempt);
  const btn = document.querySelector("[data-ac-send]");
  const left = st.attempt.questionIds.filter((id) => st.attempt.answers[id] === undefined).length;
  if (btn) btn.disabled = left > 0;
  // Só a contagem: dizer aqui se acertou entregaria o gabarito de uma prova que vale XP e R$.
  if (first && left && left === Math.floor(st.attempt.questionIds.length / 2)) capySays(quizLine(left));
}

// =====================================================================
// RH — menu lateral › Academia: cursos, aulas, perguntas, prévia e quem já fez
// =====================================================================
const ad = { body: null, employees: [], isCurrent: () => true, catalog: { courses: [], lessons: [] }, rawLessons: [], progress: [], results: [], settings: null, moneyBusy: false, view: "list", courseId: null, lessonId: null, draft: null, reportCourseId: null, busy: false, previewDraft: false, from: "course" };
const uid = () => auth.currentUser?.uid || null;

// Tela própria do RH no menu lateral (Academia), fora de Checklists.
export async function renderAcademyPage(content) {
  content.innerHTML = `<div class="welcome-row"><div><div class="eyebrow">TREINAMENTO DA EQUIPE</div><h1>Academia Città</h1><p class="muted">Cursos em vídeo com perguntas. Quem passa ganha XP e, com a recompensa ligada, R$ por aula (uma vez por aula).</p></div></div>
    <div id="acAdminPage"><p class="muted">Carregando…</p></div>`;
  const body = content.querySelector("#acAdminPage");
  let employees = [];
  try { employees = (await getDocs(collection(db, "employees"))).docs.map((d) => ({ id: d.id, ...d.data() })); } catch (e) { console.warn(e); }
  if (!body.isConnected) return; // o RH trocou de tela enquanto carregava
  return renderAcademyAdmin(body, employees, () => body.isConnected);
}

export async function renderAcademyAdmin(body, employees = [], isCurrent = () => true) {
  Object.assign(ad, { body, employees, isCurrent, view: "list" });
  body.innerHTML = '<p class="muted">Carregando…</p>';
  try {
    await loadAdminCatalog();
    if (!ad.catalog.courses.length) await importStarterCourse();
    await importExtraCourses();
    await refreshDraftLessons();
    await fixBoasPraticas();
    await moveAnswerKeys();
  } catch (e) {
    console.error(e);
    if (!isCurrent()) return;
    body.innerHTML = '<div class="panel ck-admin-panel"><p class="form-error">Não foi possível ler a Academia. Se acabou de atualizar o sistema, publique as regras novas do Firestore.</p></div>';
    return;
  }
  if (!isCurrent()) return; // o RH trocou de aba enquanto carregava
  adminRender();
}
async function loadAdminCatalog() {
  const [c, l, p, k, r, s] = await Promise.all([getDocs(collection(db, COURSES)), getDocs(collection(db, LESSONS)), getDocs(collection(db, PROGRESS)),
    getDocs(collection(db, KEYS)), getDocs(collection(db, RESULTS)).catch(() => null), getDoc(doc(db, ...SETTINGS)).catch(() => null)]);
  const w = await getDoc(doc(db, ...WELCOME_DOC)).catch(() => null);
  ad.welcome = w?.exists() ? cleanWelcome(w.data()) : null;
  const keys = new Map(docs(k).map((x) => [x.id, x]));
  ad.rawLessons = docs(l);
  // O RH edita com o gabarito junto (vem de academy_keys; aulas antigas ainda podem ter "correct" na própria pergunta).
  ad.catalog = { courses: docs(c), lessons: ad.rawLessons.map((x) => joinAnswerKey(x, keys.get(x.id))) };
  ad.progress = docs(p);
  ad.results = r ? docs(r) : [];
  ad.settings = s?.exists() ? s.data() : null;
}
// Uma vez: tira o gabarito de dentro das aulas (que a equipe lê) e guarda em academy_keys (só o RH).
async function moveAnswerKeys() {
  const pending = ad.rawLessons.filter((l) => (l.questions || []).some((q) => "correct" in q));
  if (!pending.length) return;
  const batch = writeBatch(db);
  for (const raw of pending) {
    const full = ad.catalog.lessons.find((x) => x.id === raw.id);
    const { lesson, key } = splitAnswerKey(full);
    batch.set(doc(db, KEYS, raw.id), { answers: key.answers, updatedAt: serverTimestamp(), updatedBy: uid() });
    batch.update(doc(db, LESSONS, raw.id), { questions: lesson.questions, updatedAt: serverTimestamp(), updatedBy: uid() });
  }
  await batch.commit();
  await loadAdminCatalog();
}
// Primeira vez: grava o curso "Vinhos para Iniciantes" (mesmos ids de aula, então o progresso e o XP
// de quem já fez continuam valendo).
async function importStarterCourse() {
  const seed = seedCatalog();
  const batch = writeBatch(db);
  for (const c of seed.courses) { const { id, ...data } = c; batch.set(doc(db, COURSES, id), { ...data, createdAt: serverTimestamp(), createdBy: uid(), updatedAt: serverTimestamp(), updatedBy: uid() }); }
  for (const l of seed.lessons) {
    const { id, ...data } = l;
    const { lesson, key } = splitAnswerKey(data);
    batch.set(doc(db, LESSONS, id), { ...lesson, createdAt: serverTimestamp(), createdBy: uid(), updatedAt: serverTimestamp(), updatedBy: uid() });
    batch.set(doc(db, KEYS, id), { answers: key.answers, updatedAt: serverTimestamp(), updatedBy: uid() });
  }
  await batch.commit();
  await loadAdminCatalog();
}

// Cursos prontos novos (ex.: Boas práticas): entram uma vez, como rascunho, se o id ainda não existe.
// Arquivar não apaga, então um curso que o RH arquivou não volta.
async function importExtraCourses() {
  const have = new Set(ad.catalog.courses.map((c) => c.id));
  const missing = extraSeedCourses().filter((x) => !have.has(x.course.id));
  if (!missing.length) return;
  const batch = writeBatch(db);
  for (const { course, lessons } of missing) {
    const { id, ...data } = course;
    batch.set(doc(db, COURSES, id), { ...data, createdAt: serverTimestamp(), createdBy: uid(), updatedAt: serverTimestamp(), updatedBy: uid() });
    for (const l of lessons) {
      const { id: lid, ...ldata } = l;
      const { lesson, key } = splitAnswerKey(ldata);
      batch.set(doc(db, LESSONS, lid), { ...lesson, createdAt: serverTimestamp(), createdBy: uid(), updatedAt: serverTimestamp(), updatedBy: uid() });
      batch.set(doc(db, KEYS, lid), { answers: key.answers, updatedAt: serverTimestamp(), updatedBy: uid() });
    }
  }
  await batch.commit();
  await loadAdminCatalog();
}

// Correção no texto de um curso pronto chega ao rascunho que o RH ainda não editou (regra em staleDraftLessons).
async function refreshDraftLessons() {
  const stale = staleDraftLessons(ad.catalog);
  if (!stale.length) return;
  const batch = writeBatch(db);
  for (const l of stale) {
    const { lesson, key } = splitAnswerKey(l);
    batch.update(doc(db, LESSONS, l.id), { title: lesson.title, summary: lesson.summary, content: lesson.content, questions: lesson.questions, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), updatedBy: uid() });
    batch.set(doc(db, KEYS, l.id), { answers: key.answers, updatedAt: serverTimestamp(), updatedBy: uid() });
  }
  await batch.commit();
  await loadAdminCatalog();
}

// Números mais rígidos nas normas de SP: corrige só o texto da aula, sem tocar em perguntas, XP, situação ou progresso.
// Se falhar, a Academia abre assim mesmo e tenta na próxima vez.
async function fixBoasPraticas() {
  const lesson = ad.catalog.lessons.find((l) => fixedBoasPraticas(l));
  if (!lesson) return;
  try {
    await updateDoc(doc(db, LESSONS, lesson.id), { content: fixedBoasPraticas(lesson), updatedAt: serverTimestamp(), updatedBy: uid() });
    await loadAdminCatalog();
  } catch (e) { console.error(e); }
}

// Curso em arquivo (ex.: receitas da casa, que não podem ir para o repositório): grava como rascunho.
async function importCourseFile(input) {
  const file = input.files?.[0], err = document.getElementById("aaImportError");
  if (!file || ad.busy) return;
  err.textContent = "";
  const fail = (msg) => { err.textContent = msg; input.value = ""; };
  if (file.size > 900000) return fail("Arquivo grande demais para um curso.");
  ad.busy = true;
  try {
    const parsed = parseCourseFile(await file.text(), ad.catalog.courses.length + 1);
    if (parsed.errors.length) return fail(parsed.errors.slice(0, 5).join(" "));
    await loadAdminCatalog(); // situação de agora: outra pessoa pode ter publicado enquanto a tela estava aberta
    const { action, reason } = courseFileAction(ad.catalog, parsed);
    if (action === "blocked") return fail(reason);
    if (action === "replace" && !confirm(`"${parsed.course.title}" já existe como rascunho. Trocar pelo conteúdo do arquivo? O que foi editado nele pela tela se perde.`)) { input.value = ""; return; }
    const { id, ...data } = parsed.course, old = ad.catalog.courses.find((c) => c.id === id);
    const batch = writeBatch(db);
    const stamp = (cur) => ({ createdAt: cur?.createdAt || serverTimestamp(), createdBy: cur?.createdBy || uid(), updatedAt: serverTimestamp(), updatedBy: uid() });
    batch.set(doc(db, COURSES, id), { ...data, order: old?.order ?? data.order, ...stamp(old) });
    for (const l of parsed.lessons) {
      const { id: lid, ...ldata } = l, { lesson, key } = splitAnswerKey(ldata);
      batch.set(doc(db, LESSONS, lid), { ...lesson, ...stamp(findLesson(ad.catalog, lid)) });
      batch.set(doc(db, KEYS, lid), { answers: key.answers, updatedAt: serverTimestamp(), updatedBy: uid() });
    }
    await batch.commit();
    await loadAdminCatalog();
    ad.courseId = id; ad.view = "course"; adminRender(); toastAdmin("Curso importado como rascunho.");
  } catch (e) { console.error(e); fail("Não foi possível importar. Confira a internet e tente de novo."); }
  finally { ad.busy = false; }
}

function adminRender() {
  if (!ad.body || !ad.isCurrent()) return;
  const html = ad.view === "welcome" ? adminWelcomeForm() : ad.view === "welcome-preview" ? adminWelcomePreview() : ad.view === "course" ? adminCourseView() : ad.view === "lesson" ? adminLessonForm() : ad.view === "preview" ? adminPreview() : adminListView();
  ad.body.innerHTML = `<div id="acAdmin" class="ac-admin">${html}</div>`;
  const root = ad.body.querySelector("#acAdmin");
  root.addEventListener("click", onAdminClick);
  root.addEventListener("submit", onAdminSubmit);
  root.addEventListener("change", onAdminChange);
  window.scrollTo?.(0, 0);
}
const STATUS_LABEL = { published: "Publicado", draft: "Rascunho", archived: "Arquivado" };
const statusChip = (s) => `<span class="ac-chip is-${esc(s)}">${esc(STATUS_LABEL[s] || s)}</span>`;

function adminListView() {
  const courses = catalogView(ad.catalog, { admin: true });
  const resById = new Map(ad.results.map((r) => [r.employeeId || r.id, r]));
  const merged = ad.employees.map((e) => { const p = ad.progress.find((x) => (x.employeeId || x.id) === e.id); const r = resById.get(e.id); return p || r ? { ...mergeProgress(p || {}, r || {}), employeeId: e.id } : null; }).filter(Boolean);
  const team = teamProgress(courses.filter((c) => c.status === "published"), ad.employees, merged);
  const per = rewardAmount(ad.settings);
  const paidTotal = ad.results.reduce((s2, r) => s2 + moneyEarned(r), 0);
  return `
    <div class="panel ck-admin-panel">
      <div class="eyebrow">ACADEMIA CITTÀ</div><h2>Cursos</h2>
      <p class="muted">A equipe vê só os cursos <b>publicados</b> e as aulas <b>visíveis</b>. Toque no curso para editar aulas, vídeos e perguntas.</p>
      <div class="ac-admin-courses">${courses.map((c) => `<button type="button" class="ac-admin-course" data-aa-course="${esc(c.id)}">
        <span class="ac-cover is-small" aria-hidden="true">${esc(c.emoji || "🎓")}</span>
        <span class="ac-grow"><b>${esc(c.title)}</b><small>${c.lessons.length} aula(s) · ${c.lessons.filter((l) => l.active !== false).reduce((s, l) => s + (l.xp || 0), 0)} XP</small></span>
        ${statusChip(c.status)}
      </button>`).join("")}</div>
      <div class="ac-form-actions"><button type="button" class="btn btn-dark" data-aa-new-course>+ Novo curso</button>
        <label class="btn btn-light ac-file-btn">Importar curso<input type="file" id="aaCourseFile" accept=".json,application/json"></label></div>
      <p class="form-error" id="aaImportError" role="alert"></p>
    </div>
    <div class="panel ck-admin-panel">
      <h3>👋 Boas-vindas</h3>
      <p class="muted">Texto que a pessoa lê antes de liberar os cursos. ${ad.welcome ? "Editado pelo RH." : "Usando o texto padrão."}</p>
      <button type="button" class="btn btn-light" data-aa-welcome>Editar boas-vindas</button>
    </div>
    <div class="panel ck-admin-panel">
      <h3>Equipe na Academia</h3>
      <p class="muted">Quem já começou, em que curso e aula está e o que falta. Mais recente primeiro.</p>
      ${team.people.length ? `<div class="ac-team">${team.people.map((pp) => `<div class="ac-team-person">
        <b class="ac-team-name">${esc(pp.name)}</b>
        ${pp.courses.map((r) => `<div class="ac-team-course${r.done ? " is-done" : ""}">
          <span class="ac-team-title">${esc(r.course.emoji || "🎓")} ${esc(r.course.title)}${r.done ? "" : ` · Aula ${r.index} de ${r.summary.total}: ${esc(r.lesson.title)}`}</span>
          <span class="ac-admin-dots">${r.summary.rows.map((x, i) => `<i class="${x.passed ? "is-pass" : x.state === "paused" ? "is-pause" : ""}" title="${esc(x.lesson.title)}${x.passed ? " · " + x.best + "%" : ""}">${x.passed ? "✓" : i + 1}</i>`).join("")}</span>
          <small class="ac-team-state is-${esc(r.kind || "done")}">${esc(r.kind === "paused" && r.until ? `Em pausa até ${untilLabel(r.until)}` : r.label)}${r.last ? ` · ${esc(agoLabel(r.last))}` : ""}</small>
        </div>`).join("")}
      </div>`).join("")}</div>` : '<p class="muted">Ninguém começou ainda.</p>'}
      ${team.notStarted.length ? `<details class="ac-team-none"><summary>${team.notStarted.length} pessoa(s) ainda não começaram</summary><p>${team.notStarted.map((x) => esc(x.name)).join(", ")}</p></details>` : ""}
    </div>
    <form class="panel ck-admin-panel ac-money" id="aaMoneyForm">
      <h3>💰 Recompensa em dinheiro</h3>
      ${per ? `<p><span class="ac-on">Ligada</span> ${brl(per)} por aula aprovada, uma vez por aula.</p>` : `<p><span class="ac-off">Desligada</span> A Academia vale só XP e conquistas.</p>`}
      <label class="ac-money-value">Valor por aula (R$)<input name="perLesson" inputmode="decimal" value="${esc(String(ad.settings?.perLesson ?? 1).replace(".", ","))}"></label>
      <div class="ac-form-actions">
        <button type="submit" class="btn btn-dark" name="on" ${ad.moneyBusy ? "disabled" : ""}>${per ? "Salvar valor" : "Ligar recompensa"}</button>
        ${per ? `<button type="button" class="btn btn-light" data-aa-money-off ${ad.moneyBusy ? "disabled" : ""}>Desligar</button>` : ""}
      </div>
      <p class="form-error" id="aaMoneyError" role="alert"></p>
      <small class="muted">O sistema corrige a avaliação e lança o valor nos Ganhos da pessoa, no Pagar, como "🎓 Academia". Vale só para aulas aprovadas depois de ligar (nada retroativo). Já creditado: <b>${brl(paidTotal)}</b>.</small>
    </form>`;
}

function adminCourseView() {
  const isNew = !ad.courseId;
  const c = isNew ? { title: "", subtitle: "", emoji: "🎓", status: "draft", lessons: [] } : catalogView(ad.catalog, { admin: true }).find((x) => x.id === ad.courseId);
  if (!c) { ad.view = "list"; return adminListView(); }
  return `
    <button type="button" class="ac-back" data-aa-list>‹ Cursos</button>
    <form class="panel ck-admin-panel ck-form ac-admin-form" id="aaCourseForm">
      <h2>${isNew ? "Novo curso" : "Curso"}</h2>
      <div class="ac-row"><label class="ac-emoji-field">Ícone<input name="emoji" maxlength="8" value="${esc(c.emoji || "🎓")}"></label>
        <label class="ac-grow">Nome do curso<input name="title" maxlength="100" required value="${esc(c.title)}" placeholder="Ex.: Como tirar o chopp perfeito"></label></div>
      <label>Frase curta (aparece embaixo do nome)<input name="subtitle" maxlength="160" value="${esc(c.subtitle || "")}"></label>
      <label>Situação<select name="status">${["draft", "published", "archived"].map((s) => `<option value="${s}" ${c.status === s ? "selected" : ""}>${STATUS_LABEL[s]}${s === "published" ? " (a equipe vê)" : s === "draft" ? " (só o RH vê)" : " (some para todos)"}</option>`).join("")}</select></label>
      <p class="form-error" id="aaCourseError" role="alert"></p>
      <button type="submit" class="btn btn-dark">${isNew ? "Criar curso" : "Salvar curso"}</button>
    </form>
    ${isNew ? "" : `<div class="panel ck-admin-panel">
      <h3>Aulas</h3>
      <p class="muted">Abrem nessa ordem para a equipe. Use ↑ ↓ para mudar.</p>
      ${c.lessons.length ? `<ol class="ac-admin-lesson-list">${c.lessons.map((l, i) => `<li>
        <div><b>${esc(l.title)}</b><small>${l.video?.id ? "▶ vídeo · " : ""}${(l.questions || []).length} perguntas · ${l.xp} XP ${l.active === false ? '· <span class="ac-chip is-draft">Escondida</span>' : ""}</small></div>
        <span class="ac-admin-lesson-btns">
          <button type="button" class="ac-icon-btn" data-aa-move="${esc(l.id)}" data-dir="-1" ${i === 0 ? "disabled" : ""} aria-label="Subir">↑</button>
          <button type="button" class="ac-icon-btn" data-aa-move="${esc(l.id)}" data-dir="1" ${i === c.lessons.length - 1 ? "disabled" : ""} aria-label="Descer">↓</button>
          <button type="button" class="ac-icon-btn" data-aa-preview="${esc(l.id)}" aria-label="Ver como a equipe vê">👁</button>
          <button type="button" class="btn btn-dark" data-aa-edit="${esc(l.id)}">Editar</button>
        </span></li>`).join("")}</ol>` : '<p class="muted">Nenhuma aula ainda.</p>'}
      <button type="button" class="btn btn-dark" data-aa-new-lesson>+ Nova aula</button>
    </div>`}`;
}

function blankQuestion() { return { id: newId("q"), text: "", options: ["", "", "", ""], correct: -1, hint: "" }; }
function adminLessonForm() {
  const l = ad.draft;
  if (!l) { ad.view = "course"; return adminCourseView(); }
  return `
    <button type="button" class="ac-back" data-aa-back-course>‹ Voltar ao curso</button>
    <form class="panel ck-admin-panel ck-form ac-admin-form" id="aaLessonForm">
      <h2>${l.id ? "Editar aula" : "Nova aula"}</h2>
      <label>Título<input name="title" maxlength="100" required value="${esc(l.title || "")}"></label>
      <label>Resumo (1 frase)<input name="summary" maxlength="300" value="${esc(l.summary || "")}"></label>
      <div class="ac-row">
        <label>XP da aula<input name="xp" type="number" min="${LIMITS.xpMin}" max="${LIMITS.xpMax}" required value="${esc(l.xp ?? 30)}"></label>
        <label>Minutos<input name="minutes" type="number" min="1" max="120" value="${esc(l.minutes ?? 5)}"></label>
      </div>
      <label>Vídeo do YouTube (link, opcional)<input name="videoUrl" inputmode="url" placeholder="https://www.youtube.com/watch?v=…" value="${esc(l.videoUrl ?? l.video?.url ?? "")}"></label>
      <label>Assistir pelo menos (%) para liberar a avaliação<input name="minWatchPct" type="number" min="10" max="100" value="${esc(l.minWatchPct ?? l.video?.minWatchPct ?? 80)}"></label>
      <label>Texto da aula<textarea name="content" rows="10" maxlength="${LIMITS.contentMax}">${esc(l.content || "")}</textarea></label>
      <details class="ac-format-help"><summary>ⓘ Como formatar o texto</summary>
        <p><code>## Título</code> vira um subtítulo · <code>- item</code> vira lista · <code>**palavra**</code> fica em negrito · <code>&gt; dica</code> vira "Dica do Città" · <code>&gt;&gt; exemplo</code> vira "Na prática".</p></details>
      <label class="ac-check"><input type="checkbox" name="active" ${l.active !== false ? "checked" : ""}> Aula visível para a equipe</label>
      <h3>Perguntas (${(l.questions || []).length})</h3>
      <p class="muted">Mínimo ${LIMITS.minQuestions}. Cada avaliação sorteia 5 e embaralha as alternativas. Marque a certa. A dica aparece para quem errar (sem mostrar a resposta).</p>
      <div class="ac-admin-questions">${(l.questions || []).map((q, i) => `
        <fieldset class="ac-admin-q" data-q="${esc(q.id)}">
          <legend>Pergunta ${i + 1} <button type="button" class="text-button" data-aa-del-q="${esc(q.id)}">Remover</button></legend>
          <input name="q_text" maxlength="${LIMITS.questionMax}" placeholder="Pergunta" value="${esc(q.text)}">
          ${[0, 1, 2, 3].map((oi) => `<label class="ac-admin-opt"><input type="radio" name="q_correct_${esc(q.id)}" value="${oi}" ${q.correct === oi ? "checked" : ""} aria-label="Alternativa ${"ABCD"[oi]} é a certa"><span>${"ABCD"[oi]}</span><input name="q_opt" data-oi="${oi}" maxlength="${LIMITS.optionMax}" placeholder="Alternativa ${"ABCD"[oi]}" value="${esc(q.options?.[oi] || "")}"></label>`).join("")}
          <input name="q_hint" maxlength="${LIMITS.hintMax}" placeholder="Dica de revisão (ex.: Reveja a parte X)" value="${esc(q.hint || "")}">
        </fieldset>`).join("")}</div>
      <small class="muted">Marque o círculo da alternativa certa.</small>
      <button type="button" class="btn btn-light" data-aa-add-q>+ Pergunta</button>
      <ul class="form-error ac-errors" id="aaLessonErrors" role="alert"></ul>
      <div class="ac-form-actions">
        <button type="submit" class="btn btn-dark">${ad.busy ? "Salvando…" : "Salvar aula"}</button>
        <button type="button" class="btn btn-light" data-aa-preview-draft>👁 Ver como a equipe vê</button>
      </div>
    </form>`;
}
// Lê o formulário da aula para o rascunho (sem perder o que foi digitado ao re-desenhar a tela).
function readLessonForm() {
  const f = document.getElementById("aaLessonForm");
  if (!f || !ad.draft) return ad.draft;
  const v = (n) => f.elements[n]?.value ?? "";
  const questions = [...f.querySelectorAll(".ac-admin-q")].map((fs) => {
    const correct = fs.querySelector("input[type=radio]:checked");
    return { id: fs.dataset.q, text: fs.querySelector('[name="q_text"]').value, options: [...fs.querySelectorAll('[name="q_opt"]')].map((i) => i.value), correct: correct ? Number(correct.value) : -1, hint: fs.querySelector('[name="q_hint"]').value };
  });
  Object.assign(ad.draft, { title: v("title"), summary: v("summary"), xp: v("xp"), minutes: v("minutes"), videoUrl: v("videoUrl"), minWatchPct: v("minWatchPct"), content: v("content"), active: !!f.elements.active?.checked, questions });
  return ad.draft;
}

function adminPreview() {
  const src = ad.previewDraft && ad.draft ? { ...cleanLesson(ad.draft).lesson, id: ad.draft.id || "previa" } : findLesson(ad.catalog, ad.lessonId);
  if (!src) { ad.view = "course"; return adminCourseView(); }
  const lesson = src;
  const sample = { questionIds: selectQuestions(lesson, []), optionOrder: {}, answers: {} };
  return `
    <button type="button" class="ac-back" data-aa-back-preview>‹ Voltar</button>
    <p class="ac-preview-note">👁 Prévia: é assim que a equipe vê a aula. Na avaliação de verdade as perguntas e as alternativas são sorteadas e a certa não aparece.</p>
    <div class="ac-preview-phone">
      <div class="emp-card ac-lesson-card">
        <small class="ac-eyebrow">AULA</small>
        <h3>${esc(lesson.title)}</h3>
        ${lessonBody(lesson, { preview: true })}
      </div>
      <div class="ac-actions"><span class="btn btn-dark emp-btn is-fake">Fazer avaliação (${sample.questionIds.length} perguntas)</span><small class="emp-hint">vale ${esc(lesson.xp)} XP</small></div>
      <h3 class="ac-preview-title">Exemplo de avaliação</h3>
      <div class="ac-quiz">${quizMarkup(lesson, sample, { preview: true })}</div>
    </div>`;
}

async function saveCourse(form) {
  const err = document.getElementById("aaCourseError");
  const existing = ad.courseId ? ad.catalog.courses.find((c) => c.id === ad.courseId) : null;
  const { course, errors } = cleanCourse({ title: form.elements.title.value, subtitle: form.elements.subtitle.value, emoji: form.elements.emoji.value, status: form.elements.status.value, order: existing?.order ?? ad.catalog.courses.length + 1 });
  if (errors.length) { err.textContent = errors.join(" "); return; }
  try {
    const id = ad.courseId || newId("curso");
    await setDoc(doc(db, COURSES, id), { ...course, createdAt: existing?.createdAt || serverTimestamp(), createdBy: existing?.createdBy || uid(), updatedAt: serverTimestamp(), updatedBy: uid() });
    ad.courseId = id;
    await loadAdminCatalog();
    ad.view = "course"; adminRender(); toastAdmin("Curso salvo.");
  } catch (e) { console.error(e); err.textContent = "Não foi possível salvar. Confira a internet e tente de novo."; }
}
async function saveLesson() {
  const draft = readLessonForm();
  const { lesson, errors } = cleanLesson(draft);
  const box = document.getElementById("aaLessonErrors");
  if (errors.length) { box.innerHTML = errors.map((e) => `<li>${esc(e)}</li>`).join(""); box.scrollIntoView?.({ block: "center" }); return; }
  const course = catalogView(ad.catalog, { admin: true }).find((c) => c.id === ad.courseId);
  const existing = draft.id ? findLesson(ad.catalog, draft.id) : null;
  const order = existing?.order ?? ((course?.lessons || []).reduce((m, l) => Math.max(m, l.order || 0), 0) + 1);
  ad.busy = true;
  try {
    const id = draft.id || newId("aula");
    const split = splitAnswerKey(lesson);
    const batch = writeBatch(db);
    batch.set(doc(db, LESSONS, id), { ...split.lesson, courseId: ad.courseId, order, createdAt: existing?.createdAt || serverTimestamp(), createdBy: existing?.createdBy || uid(), updatedAt: serverTimestamp(), updatedBy: uid() });
    batch.set(doc(db, KEYS, id), { answers: split.key.answers, updatedAt: serverTimestamp(), updatedBy: uid() });
    await batch.commit();
    await loadAdminCatalog();
    ad.draft = null; ad.view = "course"; adminRender(); toastAdmin("Aula salva.");
  } catch (e) { console.error(e); box.innerHTML = "<li>Não foi possível salvar. Confira a internet e tente de novo.</li>"; }
  finally { ad.busy = false; }
}
async function moveLesson(lessonId, dir) {
  const course = catalogView(ad.catalog, { admin: true }).find((c) => c.id === ad.courseId);
  const list = course?.lessons || [];
  const i = list.findIndex((l) => l.id === lessonId), j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  // Renumera o curso inteiro (1, 2, 3…) com a troca feita.
  const reordered = list.slice(); [reordered[i], reordered[j]] = [reordered[j], reordered[i]];
  const batch = writeBatch(db);
  reordered.forEach((l, k) => { if (l.order !== k + 1) batch.update(doc(db, LESSONS, l.id), { order: k + 1, updatedAt: serverTimestamp(), updatedBy: uid() }); });
  try { await batch.commit(); await loadAdminCatalog(); adminRender(); } catch (e) { console.error(e); toastAdmin("Não foi possível mudar a ordem agora."); }
}
// ---------- Boas-vindas (texto editável) ----------
function adminWelcomeForm() {
  const w = ad.welcomeDraft || (ad.welcomeDraft = JSON.parse(JSON.stringify(ad.welcome || WELCOME)));
  const L = WELCOME_LIMITS;
  return `
    <button type="button" class="ac-back" data-aa-list>‹ Cursos</button>
    <form class="panel ck-admin-panel ck-form ac-admin-form" id="aaWelcomeForm">
      <h2>Boas-vindas</h2>
      <p class="muted">A pessoa lê isto e toca em "Concluir boas-vindas" para liberar a Academia. Quem já concluiu não precisa concluir de novo.</p>
      <label>Título<input name="w_title" maxlength="${L.title}" required value="${esc(w.title)}"></label>
      <label>Abertura<textarea name="w_opening" rows="3" maxlength="${L.opening}">${esc(w.opening)}</textarea></label>
      <h3>Partes do texto</h3>
      ${w.sections.map((x, i) => `<fieldset class="ac-admin-q ac-welcome-sec"><legend>Parte ${i + 1}<button type="button" class="text-button" data-aa-w-del="${i}">Remover</button></legend>
        <input name="w_sec_title" maxlength="${L.sectionTitle}" placeholder="Título da parte (ex.: Nosso jeito)" value="${esc(x.title)}">
        <textarea name="w_sec_text" rows="4" maxlength="${L.sectionText}" placeholder="Texto (linha em branco separa parágrafos)">${esc(x.text)}</textarea>
      </fieldset>`).join("")}
      ${w.sections.length < L.sections ? `<button type="button" class="btn btn-light" data-aa-w-add>+ Parte</button>` : ""}
      <label>Primeiros passos (um por linha)<textarea name="w_steps" rows="5">${esc(w.steps.join("\n"))}</textarea></label>
      <label>Botão (abre o Ponto)<input name="w_action" maxlength="${L.action}" value="${esc(w.action)}"></label>
      <div class="ac-form-actions">
        <button type="submit" class="btn btn-dark" ${ad.welcomeBusy ? "disabled" : ""}>${ad.welcomeBusy ? "Salvando…" : "Salvar"}</button>
        <button type="button" class="btn btn-light" data-aa-w-preview>Ver como a equipe vê</button>
        ${ad.welcome ? `<button type="button" class="btn btn-light" data-aa-w-reset>Voltar ao texto padrão</button>` : ""}
      </div>
      <p class="form-error" id="aaWelcomeError" role="alert"></p>
    </form>`;
}
function adminWelcomePreview() {
  return `<button type="button" class="ac-back" data-aa-welcome-back>‹ Voltar a editar</button>
    <div class="ac-preview-frame">${welcomeHtml(cleanWelcome(ad.welcomeDraft)).replace(/<div class="emp-card emp-welcome-done"[\s\S]*$/, "")}</div>`;
}
function readWelcomeForm() {
  const f = document.getElementById("aaWelcomeForm"); if (!f) return;
  const titles = [...f.querySelectorAll('[name="w_sec_title"]')].map((x) => x.value);
  const texts = [...f.querySelectorAll('[name="w_sec_text"]')].map((x) => x.value);
  ad.welcomeDraft = {
    title: f.elements.w_title.value, opening: f.elements.w_opening.value,
    sections: titles.map((t, i) => ({ title: t, text: texts[i] || "" })),
    steps: f.elements.w_steps.value.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, WELCOME_LIMITS.steps),
    action: f.elements.w_action.value,
  };
}
async function saveWelcome(reset = false) {
  if (!reset) readWelcomeForm();
  const data = welcomeForSave(reset ? WELCOME : ad.welcomeDraft);
  ad.welcomeBusy = true; adminRender();
  try {
    await setDoc(doc(db, ...WELCOME_DOC), { ...data, updatedAt: serverTimestamp(), updatedBy: uid() });
    ad.welcome = data; ad.welcomeDraft = null; ad.view = "list"; toastAdmin(reset ? "Voltou ao texto padrão." : "Boas-vindas salvas.");
  } catch (e) { console.error(e); toastAdmin("Não foi possível salvar agora."); }
  finally { ad.welcomeBusy = false; adminRender(); }
}
function toastAdmin(text) {
  const el = document.createElement("div");
  el.className = "ac-admin-toast"; el.textContent = text; el.setAttribute("role", "status");
  document.body.appendChild(el); setTimeout(() => el.remove(), 2200);
}

function onAdminClick(event) {
  const t = event.target;
  if (t.closest("[data-aa-money-off]")) return saveMoney(false, null);
  if (t.closest("[data-aa-welcome]")) { ad.welcomeDraft = null; ad.view = "welcome"; return adminRender(); }
  if (t.closest("[data-aa-welcome-back]")) { ad.view = "welcome"; return adminRender(); }
  if (t.closest("[data-aa-w-preview]")) { readWelcomeForm(); ad.view = "welcome-preview"; return adminRender(); }
  if (t.closest("[data-aa-w-add]")) { readWelcomeForm(); ad.welcomeDraft.sections.push({ title: "", text: "" }); return adminRender(); }
  const wdel = t.closest("[data-aa-w-del]"); if (wdel) { readWelcomeForm(); ad.welcomeDraft.sections.splice(Number(wdel.dataset.aaWDel), 1); return adminRender(); }
  if (t.closest("[data-aa-w-reset]")) return saveWelcome(true);
  if (t.closest("[data-aa-list]")) { ad.view = "list"; ad.courseId = null; return adminRender(); }
  const course = t.closest("[data-aa-course]"); if (course) { ad.courseId = course.dataset.aaCourse; ad.view = "course"; return adminRender(); }
  if (t.closest("[data-aa-new-course]")) { ad.courseId = null; ad.view = "course"; return adminRender(); }
  if (t.closest("[data-aa-new-lesson]")) { ad.draft = { id: null, title: "", summary: "", xp: 30, minutes: 5, content: "", active: true, questions: Array.from({ length: LIMITS.minQuestions }, blankQuestion) }; ad.view = "lesson"; return adminRender(); }
  const edit = t.closest("[data-aa-edit]");
  if (edit) { const l = findLesson(ad.catalog, edit.dataset.aaEdit); if (!l) return; const { createdAt, updatedAt, ...plain } = l; ad.draft = JSON.parse(JSON.stringify({ ...plain, videoUrl: l.video?.url || "", minWatchPct: l.video?.minWatchPct ?? 80 })); ad.view = "lesson"; return adminRender(); }
  const move = t.closest("[data-aa-move]"); if (move) return moveLesson(move.dataset.aaMove, Number(move.dataset.dir));
  const prev = t.closest("[data-aa-preview]"); if (prev) { ad.lessonId = prev.dataset.aaPreview; ad.previewDraft = false; ad.from = "course"; ad.view = "preview"; return adminRender(); }
  if (t.closest("[data-aa-preview-draft]")) { readLessonForm(); ad.previewDraft = true; ad.from = "lesson"; ad.view = "preview"; return adminRender(); }
  if (t.closest("[data-aa-back-preview]")) { ad.view = ad.from === "lesson" ? "lesson" : "course"; return adminRender(); }
  if (t.closest("[data-aa-back-course]")) { ad.draft = null; ad.view = "course"; return adminRender(); }
  if (t.closest("[data-aa-add-q]")) { readLessonForm(); ad.draft.questions.push(blankQuestion()); adminRender(); [...document.querySelectorAll(".ac-admin-q")].pop()?.querySelector("input")?.focus(); return; }
  const del = t.closest("[data-aa-del-q]"); if (del) { readLessonForm(); ad.draft.questions = ad.draft.questions.filter((q) => q.id !== del.dataset.aaDelQ); return adminRender(); }
}
async function saveMoney(on, form) {
  const err = document.getElementById("aaMoneyError");
  const v = Math.round(Number(String(form?.elements.perLesson?.value ?? ad.settings?.perLesson ?? 1).replace(/[R$\s]/g, "").replace(",", ".")) * 100) / 100;
  if (on && !(v > 0 && v <= REWARD_MAX)) { if (err) err.textContent = `Valor entre R$ 0,01 e ${brl(REWARD_MAX)}.`; return; }
  if (on && !rewardAmount(ad.settings) && !confirm(`Ligar ${brl(v)} por aula aprovada? Vale só para aulas aprovadas daqui para frente.`)) return;
  ad.moneyBusy = true; adminRender();
  try {
    await setDoc(doc(db, ...SETTINGS), { moneyOn: !!on, perLesson: v > 0 && v <= REWARD_MAX ? v : 1, updatedAt: serverTimestamp(), updatedBy: uid() });
    await loadAdminCatalog(); toastAdmin(on ? "Recompensa ligada." : "Recompensa desligada.");
  } catch (e) { console.error(e); toastAdmin("Não foi possível salvar agora."); }
  finally { ad.moneyBusy = false; adminRender(); }
}
function onAdminSubmit(event) {
  event.preventDefault(); event.stopPropagation();
  if (event.target.id === "aaWelcomeForm") return saveWelcome(false);
  if (event.target.id === "aaMoneyForm") return saveMoney(true, event.target);
  if (event.target.id === "aaCourseForm") return saveCourse(event.target);
  if (event.target.id === "aaLessonForm") return saveLesson();
}
function onAdminChange(event) {
  event.stopPropagation();
  const t = event.target;
  if (t.id === "aaCourseFile") return importCourseFile(t);
}
