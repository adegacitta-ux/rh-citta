// Academia Città — telas do colaborador (Mais › Academia Città) e do RH (Checklists › Academia).
// Regras em academia.mjs (testadas) e segurança no firestore.rules (academy_progress + XP da aula).
// Leituras: 1 documento por pessoa (academy_progress/{id}). Escritas: 1 quando termina o vídeo e
// 1 lote por avaliação enviada. Nada aqui mexe em pagamento, ponto, escala, taxa ou bônus.
import { auth, db } from "./firebase.js";
import {
  collection, doc, getDoc, getDocs, runTransaction, serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import {
  ACADEMY_RULES, COURSE, LESSONS, QUESTIONS_BY_ID, BADGES, MONEY_REWARDS_ENABLED, lessonById, lessonStates, courseSummary,
  earnedBadges, newAttempt, gradeAttempt, submittedRecord, progressAfterSubmit, progressAfterVideo, academyXpEvent,
  mergeWatched, watchedPct, renderLessonContent, adminRows
} from "./academia.mjs?v=20261214-academia1";

const PROGRESS = "academy_progress";
const EVENTS = "gamificationEvents";
const PROFILES = "gamificationProfiles";

function esc(v = "") { return String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function help(title, lines) {
  return '<details class="emp-help"><summary>ⓘ ' + esc(title) + "</summary>" + lines.map((l) => "<p>" + esc(l) + "</p>").join("") + "</details>";
}
function untilLabel(ms) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(ms)).replace(".", "");
}
function store(key, value) { try { if (value === undefined) return JSON.parse(localStorage.getItem(key) || "null"); if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); } catch (e) { return null; } }

// =====================================================================
// Colaborador
// =====================================================================
const st = { employeeId: null, progress: null, loadedAt: 0, loading: false, view: "home", lessonId: null, attempt: null, result: null, saving: false };
const attemptKey = (lid) => `rhCittaAcademiaTentativa:${st.employeeId}:${lid}`;
const watchKey = (lid) => `rhCittaAcademiaVideo:${st.employeeId}:${lid}`;

export function mountAcademy({ employeeId }) {
  st.employeeId = employeeId;
  const root = document.getElementById("employeeAcademy");
  if (!root || root.dataset.bound) return;
  root.dataset.bound = "1";
  root.addEventListener("click", onClick);
  root.addEventListener("change", onChange);
  root.addEventListener("submit", (e) => { e.preventDefault(); submitQuiz(); });
}

export async function refreshAcademy(force = false) {
  const root = document.getElementById("employeeAcademy");
  if (!root || !st.employeeId || st.loading) return;
  if (!force && st.progress && Date.now() - st.loadedAt < 30000) { render(); return; }
  st.loading = true;
  if (!st.progress) root.innerHTML = '<p class="muted">Carregando…</p>';
  try {
    const snap = await getDoc(doc(db, PROGRESS, st.employeeId));
    st.progress = snap.exists() ? snap.data() : { employeeId: st.employeeId, lessons: {} };
    st.loadedAt = Date.now();
    render();
  } catch (e) {
    console.error(e);
    root.innerHTML = '<div class="emp-card"><p class="form-error">Não foi possível abrir a Academia agora. Confira a internet e tente de novo.</p><button class="btn btn-dark emp-btn" type="button" data-ac-reload>Tentar de novo</button></div>';
  } finally { st.loading = false; }
}

function render() {
  const root = document.getElementById("employeeAcademy");
  if (!root) return;
  if (st.view === "lesson") root.innerHTML = lessonView();
  else if (st.view === "quiz") root.innerHTML = quizView();
  else if (st.view === "result") root.innerHTML = resultView();
  else root.innerHTML = homeView();
  if (st.view === "lesson") startVideo();
  window.scrollTo?.(0, 0);
}

function homeView() {
  const s = courseSummary(st.progress);
  const badges = earnedBadges(st.progress);
  return `
    <div class="emp-card ac-course">
      <div class="ac-cover" aria-hidden="true">🍷</div>
      <small class="ac-eyebrow">CURSO</small>
      <h3>${esc(COURSE.title)}</h3>
      <p>${esc(COURSE.subtitle)}</p>
      <div class="ac-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${s.pct}"><i style="width:${s.pct}%"></i></div>
      <small class="ac-progress-text">${s.complete ? "✓ Curso concluído" : `${s.done} de ${s.total} aulas`} · ${s.xp} XP ganhos</small>
    </div>
    <ol class="ac-lessons">${s.rows.map((r, i) => `
      <li><button type="button" class="ac-lesson is-${r.state}" data-ac-open="${esc(r.lesson.id)}" ${r.state === "locked" ? "disabled" : ""}>
        <span class="ac-num">${r.passed ? "✓" : r.state === "locked" ? "🔒" : i + 1}</span>
        <span class="ac-lesson-main"><b>${esc(r.lesson.title)}</b>
          <small>${r.state === "passed" ? `Aprovada · nota ${r.best}% · +${r.xp} XP` : r.state === "locked" ? "Libera depois da aula anterior" : r.state === "paused" ? `Pausa até ${esc(untilLabel(r.status.lockedUntil))}` : `${r.lesson.video?.id ? "▶ Vídeo + " : ""}${r.lesson.minutes} min · vale ${r.lesson.xp} XP`}</small></span>
        <span class="ac-go" aria-hidden="true">›</span>
      </button></li>`).join("")}
    </ol>
    <div class="emp-card ac-badges"><h3>Conquistas</h3>
      <div class="ck-medals">${BADGES.map((b) => `<div class="ck-medal${badges.has(b.id) ? "" : " is-locked"}"><span>${b.emoji}</span><b>${esc(b.label)}</b><small>${badges.has(b.id) ? "conquistada" : esc(b.hint)}</small></div>`).join("")}</div>
    </div>
    ${help("Como funciona a Academia", [
      "Assista ao vídeo (quando a aula tiver), leia a aula e faça a avaliação de 5 perguntas.",
      `Para passar, acerte ${ACADEMY_RULES.passPct}% (4 de 5). São ${ACADEMY_RULES.maxAttempts} tentativas; depois disso a aula dá uma pausa de ${ACADEMY_RULES.cooldownHours} h para você revisar com calma.`,
      "Cada aula aprovada dá XP uma vez só, no mesmo XP da sua capivara (Meu Desenvolvimento).",
      MONEY_REWARDS_ENABLED ? "" : "Por enquanto a Academia vale XP e conquistas. Recompensa em dinheiro ainda não está ativa.",
      "XP é reconhecimento: não muda pagamento, diária, taxa de serviço, bônus nem presença.",
    ].filter(Boolean))}`;
}

function lessonView() {
  const lesson = lessonById(st.lessonId);
  const row = lessonStates(st.progress).find((r) => r.lesson.id === st.lessonId);
  if (!lesson || !row) { st.view = "home"; return homeView(); }
  const watched = store(watchKey(lesson.id)) || { s: [], d: 0 };
  const pct = watchedPct(watched.s, watched.d);
  const min = lesson.video?.minWatchPct ?? 80;
  const canQuiz = row.videoDone && row.state === "open";
  return `
    <button type="button" class="ac-back" data-ac-home>‹ Voltar</button>
    <div class="emp-card ac-lesson-card">
      <small class="ac-eyebrow">AULA ${lesson.order} DE ${LESSONS.length}</small>
      <h3>${esc(lesson.title)}</h3>
      <p class="muted">${esc(lesson.summary)}</p>
      ${row.needsVideo ? `
        <div class="ac-video"><div id="acPlayer" class="ac-player"><p class="muted">Carregando vídeo…</p></div></div>
        <div class="ac-watch" id="acWatch">${row.videoDone ? "✓ Vídeo assistido" : `<div class="ac-progress"><i style="width:${pct}%"></i></div><small>Assistido: <b data-ac-pct>${pct}</b>% · a avaliação libera em ${min}%</small>`}</div>` : ""}
      <div class="ac-content">${renderLessonContent(lesson.content)}</div>
    </div>
    <div class="ac-actions">
      ${row.state === "passed" ? `<p class="ac-ok">✓ Você já foi aprovado(a) nesta aula (nota ${row.best}%).</p>`
        : row.state === "paused" ? `<p class="ac-warn">Você usou as ${ACADEMY_RULES.maxAttempts} tentativas. A avaliação volta ${esc(untilLabel(row.status.lockedUntil))}. Aproveite para revisar a aula.</p>`
        : `<button type="button" class="btn btn-dark emp-btn" data-ac-quiz ${canQuiz ? "" : "disabled"}>Fazer avaliação (${ACADEMY_RULES.questionsPerAttempt} perguntas)</button>
           <small class="emp-hint">${canQuiz ? `${row.status.attemptsLeft} de ${ACADEMY_RULES.maxAttempts} tentativas · vale ${lesson.xp} XP` : "Assista ao vídeo para liberar a avaliação."}</small>`}
    </div>`;
}

function quizView() {
  const a = st.attempt;
  if (!a) { st.view = "lesson"; return lessonView(); }
  const lesson = lessonById(a.lessonId);
  const all = a.questionIds.every((id) => a.answers[id]);
  return `
    <button type="button" class="ac-back" data-ac-lesson>‹ Voltar para a aula</button>
    <div class="emp-card"><small class="ac-eyebrow">AVALIAÇÃO</small><h3>${esc(lesson.title)}</h3>
      <p class="muted">Acerte ${ACADEMY_RULES.passPct}% para passar. Suas respostas ficam guardadas no celular até você enviar.</p></div>
    <form id="acQuiz" class="ac-quiz">${a.questionIds.map((id, i) => {
      const q = QUESTIONS_BY_ID[id];
      const byId = Object.fromEntries(q.options.map((o) => [o.id, o.text]));
      return `<fieldset class="emp-card ac-q"><legend><span>${i + 1}</span>${esc(q.text)}</legend>
        ${a.optionOrder[id].map((oid) => `<label class="ac-opt"><input type="radio" name="${esc(id)}" value="${esc(oid)}" ${a.answers[id] === oid ? "checked" : ""}><span>${esc(byId[oid])}</span></label>`).join("")}
      </fieldset>`;
    }).join("")}
      <p class="form-error" id="acQuizError" role="alert"></p>
      <button type="submit" class="btn btn-dark emp-btn" data-ac-send ${all && !st.saving ? "" : "disabled"}>${st.saving ? "Enviando…" : "Enviar respostas"}</button>
    </form>`;
}

function resultView() {
  const r = st.result;
  if (!r) { st.view = "home"; return homeView(); }
  const lesson = lessonById(r.lessonId);
  const row = lessonStates(st.progress).find((x) => x.lesson.id === r.lessonId);
  const next = LESSONS.find((l) => l.order === lesson.order + 1);
  if (r.grade.passed) {
    return `<div class="emp-card ac-result is-pass">
      <div class="ac-result-icon" aria-hidden="true">🎉</div>
      <h3>Aprovado(a)!</h3>
      <p>Você acertou <b>${r.grade.correct} de ${r.grade.total}</b> (${r.grade.scorePct}%).</p>
      ${r.xpGiven ? `<p class="ac-xp">+${r.xpGiven} XP para a sua capivara</p>` : ""}
      ${(r.newBadges || []).map((id) => { const b = BADGES.find((x) => x.id === id); return b ? `<p class="ac-new-badge">${b.emoji} Nova conquista: <b>${esc(b.label)}</b></p>` : ""; }).join("")}
      ${next ? `<button type="button" class="btn btn-dark emp-btn" data-ac-open="${esc(next.id)}">Próxima aula: ${esc(next.title)}</button>` : ""}
      <button type="button" class="text-button" data-ac-home>Ver o curso</button>
    </div>`;
  }
  const paused = row?.status.lockedUntil;
  return `<div class="emp-card ac-result is-fail">
    <div class="ac-result-icon" aria-hidden="true">📚</div>
    <h3>Quase lá</h3>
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
  const lesson = lessonById(st.lessonId);
  const host = document.getElementById("acPlayer");
  if (!lesson?.video?.id || !host) return;
  const lid = lesson.id;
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
      if (pct >= (lesson.video.minWatchPct ?? 80)) markVideoDone(lid, "player");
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
    <a class="btn btn-light emp-btn" href="${esc(lesson.video.url)}" target="_blank" rel="noopener">▶ Abrir no YouTube</a>
    ${done ? "" : '<button type="button" class="text-button" data-ac-declare>Já assisti ao vídeo inteiro</button>'}</div>`;
}
async function markVideoDone(lid, mode) {
  if (st.progress?.lessons?.[lid]?.videoDoneAt || st.saving) return;
  st.saving = true;
  try {
    const next = progressAfterVideo(st.progress, st.employeeId, lid, mode);
    await runTransaction(db, async (tx) => {
      const ref = doc(db, PROGRESS, st.employeeId);
      const cur = await tx.get(ref);
      const base = cur.exists() ? cur.data() : { lessons: {} };
      const merged = progressAfterVideo(base, st.employeeId, lid, mode, next.lessons[lid].videoDoneAt);
      tx.set(ref, { ...merged, updatedAt: serverTimestamp() });
      st.progress = merged;
    });
    const w = document.getElementById("acWatch");
    if (w) w.textContent = "✓ Vídeo assistido";
    const btn = document.querySelector("[data-ac-quiz]");
    if (btn) { btn.disabled = false; const hint = btn.nextElementSibling; const row = lessonStates(st.progress).find((r) => r.lesson.id === lid); if (hint) hint.textContent = `${row.status.attemptsLeft} de ${ACADEMY_RULES.maxAttempts} tentativas · vale ${lessonById(lid).xp} XP`; }
    const decl = document.querySelector("[data-ac-declare]"); if (decl) decl.remove();
  } catch (e) { console.warn("RH Città - Academia: vídeo não registrado", e); }
  finally { st.saving = false; }
}

// --- Avaliação ---
function openQuiz() {
  const p = st.progress?.lessons?.[st.lessonId] || {};
  const saved = store(attemptKey(st.lessonId));
  const fresh = saved && saved.lessonId === st.lessonId && saved.questionIds?.every((id) => QUESTIONS_BY_ID[id]);
  st.attempt = fresh ? saved : newAttempt(st.lessonId, p.attempts || []);
  store(attemptKey(st.lessonId), st.attempt);
  st.view = "quiz";
  render();
}
async function submitQuiz() {
  const a = st.attempt;
  if (!a || st.saving || !a.questionIds.every((id) => a.answers[id])) return;
  const row = lessonStates(st.progress).find((r) => r.lesson.id === a.lessonId);
  if (!row || row.state !== "open") { st.view = "lesson"; render(); return; }
  const grade = gradeAttempt(a);
  const record = submittedRecord(a, grade);
  const before = earnedBadges(st.progress);
  st.saving = true; render();
  try {
    let xpGiven = 0, saved = null;
    await runTransaction(db, async (tx) => {
      const ref = doc(db, PROGRESS, st.employeeId);
      const cur = await tx.get(ref);
      const base = cur.exists() ? cur.data() : { lessons: {} };
      const alreadyPassed = !!base.lessons?.[a.lessonId]?.passedAt;
      const ev = grade.passed && !alreadyPassed ? academyXpEvent({ employeeId: st.employeeId, lessonId: a.lessonId, actorUid: auth.currentUser?.uid }) : null;
      let evRef = null, profRef = null, prof = null, evExists = true;
      if (ev) {
        evRef = doc(db, EVENTS, ev.id); profRef = doc(db, PROFILES, st.employeeId);
        evExists = (await tx.get(evRef)).exists();
        prof = await tx.get(profRef);
      }
      saved = progressAfterSubmit(base, st.employeeId, a.lessonId, record);
      tx.set(ref, { ...saved, updatedAt: serverTimestamp() });
      xpGiven = 0;
      if (ev && !evExists) {
        const prev = prof.exists() ? Number(prof.data().totalXp) || 0 : 0;
        tx.set(evRef, { ...ev.data, createdAt: serverTimestamp() });
        tx.set(profRef, { employeeId: st.employeeId, totalXp: prev + ev.data.points, lastEventId: ev.id, updatedAt: serverTimestamp() });
        xpGiven = ev.data.points;
      }
    });
    st.progress = saved;
    store(attemptKey(a.lessonId), null);
    const after = earnedBadges(st.progress);
    st.result = { lessonId: a.lessonId, grade, xpGiven, newBadges: [...after].filter((id) => !before.has(id)) };
    st.attempt = null; st.view = "result";
  } catch (e) {
    console.error(e);
    st.saving = false; render();
    const err = document.getElementById("acQuizError");
    if (err) err.textContent = "Não foi possível enviar agora (internet?). Suas respostas continuam aqui: toque em Enviar de novo.";
    return;
  }
  st.saving = false; render();
}

function onClick(event) {
  const t = event.target;
  if (t.closest("[data-ac-reload]")) return refreshAcademy(true);
  const open = t.closest("[data-ac-open]");
  if (open) { st.lessonId = open.dataset.acOpen; st.view = "lesson"; return render(); }
  if (t.closest("[data-ac-home]")) { st.view = "home"; st.result = null; return render(); }
  if (t.closest("[data-ac-lesson]")) { st.view = "lesson"; return render(); }
  if (t.closest("[data-ac-quiz]")) return openQuiz();
  if (t.closest("[data-ac-declare]")) return markVideoDone(st.lessonId, "declarado");
}
function onChange(event) {
  const t = event.target;
  if (st.view !== "quiz" || !st.attempt || t.type !== "radio") return;
  st.attempt.answers[t.name] = t.value;
  store(attemptKey(st.attempt.lessonId), st.attempt);
  const btn = document.querySelector("[data-ac-send]");
  if (btn) btn.disabled = !st.attempt.questionIds.every((id) => st.attempt.answers[id]);
}

// =====================================================================
// RH — Checklists › Academia (só leitura: quem fez o quê)
// =====================================================================
export async function renderAcademyAdmin(body, employees = [], isCurrent = () => true) {
  body.innerHTML = '<p class="muted">Carregando…</p>';
  let rows = [];
  try {
    const snap = await getDocs(collection(db, PROGRESS));
    rows = adminRows(employees, snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  } catch (e) {
    if (!isCurrent()) return;
    console.error(e);
    body.innerHTML = '<div class="panel ck-admin-panel"><p class="form-error">Não foi possível ler a Academia. Se acabou de atualizar o sistema, publique as regras novas do Firestore.</p></div>';
    return;
  }
  if (!isCurrent()) return; // o RH trocou de aba enquanto carregava
  const started = rows.filter((r) => r.started);
  const done = rows.filter((r) => r.summary.complete).length;
  body.innerHTML = `
    <div class="panel ck-admin-panel">
      <div class="eyebrow">ACADEMIA CITTÀ</div><h2>🍷 ${esc(COURSE.title)}</h2>
      <p class="muted">${LESSONS.length} aulas · ${LESSONS.reduce((s, l) => s + l.xp, 0)} XP no total · aprovação com ${ACADEMY_RULES.passPct}% · ${done} pessoa(s) concluíram</p>
      <ol class="ac-admin-lessons">${LESSONS.map((l) => `<li><b>${esc(l.title)}</b> <small>${l.video?.id ? "▶ vídeo · " : ""}${l.xp} XP</small></li>`).join("")}</ol>
    </div>
    <div class="panel ck-admin-panel">
      <h3>Quem já fez</h3>
      ${started.length ? `<div class="ac-admin-table">${started.map((r) => `<div class="ac-admin-row">
        <span class="ac-admin-name">${esc(r.name)}</span>
        <span class="ac-admin-dots">${r.summary.rows.map((x) => `<i class="${x.passed ? "is-pass" : x.state === "paused" ? "is-pause" : ""}" title="${esc(x.lesson.title)}${x.passed ? " · " + x.best + "%" : ""}">${x.passed ? "✓" : x.lesson.order}</i>`).join("")}</span>
        <small>${r.summary.done}/${r.summary.total} · ${r.summary.xp} XP · ${r.tries} tentativa(s)</small>
      </div>`).join("")}</div>` : '<p class="muted">Ninguém começou ainda.</p>'}
      ${rows.length - started.length ? `<small class="muted">${rows.length - started.length} pessoa(s) ativa(s) ainda não abriram o curso.</small>` : ""}
    </div>
    <div class="panel ck-admin-panel ac-money">
      <h3>💰 Recompensa em dinheiro</h3>
      <p><span class="ac-off">Desligada</span> A Academia vale só XP e conquistas.</p>
      <small class="muted">Quando quiser ligar, peça: entra numa atualização separada e vale só para o que for feito depois (nada retroativo).</small>
    </div>`;
}
