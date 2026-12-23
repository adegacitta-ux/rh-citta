// Meu Checklist — telas do colaborador e do RH (MVP: tarefas por turno, XP e capivara).
// A lógica fica em checklist.mjs / xp.mjs (testadas) e a segurança nas regras do Firestore.
// Não mexe em ponto, escala, pagamento, taxa, bônus ou metas: só LÊ escala/ponto para saber o turno.
import { auth, db } from "./firebase.js";
import {
  collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, serverTimestamp, Timestamp, query, where, limit, arrayUnion, runTransaction, writeBatch
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import {
  CHECKLIST_MOMENTS, momentLabel, cleanTemplate, templateErrors, rolesLabel, pickTurn, planInstances, currentItems, groupItems,
  progressOf, shiftComplete, celebrationKeyFor, cheerFor, headerMessage, adminDayRows, historyByDay, historyByRole, lastDays, HISTORY_MODES, historyPeopleOptions,
  STARTER_TEMPLATES, shiftLabel, isDeclaredDone, MISSING_STATUS, cleanMissingName, approvalGain, reviewQueue
} from "./checklist.mjs?v=20261214-hist1";
import { GAMIFICATION_ROLES, ALL_ROLES, roleLabel } from "./gamification.mjs?v=20261211-conq3";
import { XP_TASK_MAX, XP_ADJUST_MAX, levelFor, levelProgress, levelsToRecord, levelUpId, taskCompletedEvent, adjustmentEvent, punctualityEvent, recognitionEvent, unseenRecognitions, unseenPenalties, workedHoursEvent, hoursToClaim, falseMarkLoss, strikeFor, talkAlerts, penaltyExplanation, penaltyNextStep, sadUntil, STRIKE_WINDOW_DAYS, lossWithinBalance, xpRemovedFrom, RECOGNITION_POINTS, RECOGNITION_REASONS, XP_RECOGNITION_MAX, LEVELS } from "./xp.mjs?v=20261222-naofez3";
import { capivaraSVG, CAPIVARA_LEVEL_TEXT } from "./capivara.mjs?v=20261223-ofensiva1";
import { PIECES } from "./capivara-pecas.mjs?v=20261223-ofensiva1";
import { loadMyGear } from "./academia.js?v=20261223-ofensiva1";
import { workDayKeyAt } from "./clock.mjs?v=20261210-noite1";
import { pushState, enablePush, disablePush } from "./push.js?v=20261222-convite1";
import { playPlim } from "./som.mjs?v=20261214-som1";

const ITEMS = "checklist_items";
const TEMPLATES = "checklist_templates";
const EVENTS = "gamificationEvents";
const PROFILES = "gamificationProfiles";
const LEVELUPS = "gamificationLevelUps";
const MISSING = "missing_items";

function esc(value = "") {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function reducedMotion() { return !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches; }
function dayLabel(key) {
  if (!key) return "";
  const s = new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" }).format(new Date(key + "T12:00:00")).replace(".", "");
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function toDate(ts) { return ts?.toDate ? ts.toDate() : ts instanceof Date ? ts : null; }
function hourLabel(ts) {
  const d = toDate(ts);
  return d ? new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(d) : "";
}
function dateTimeLabel(ts) {
  const d = toDate(ts);
  return d ? new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(d) : "";
}
function help(title, lines) {
  return '<details class="emp-help"><summary>ⓘ ' + esc(title) + "</summary>" + lines.map((l) => "<p>" + esc(l) + "</p>").join("") + "</details>";
}
function rolesChips(roles) {
  const list = (Array.isArray(roles) ? roles : []).filter((r) => r !== ALL_ROLES);
  if (!list.length) return '<span class="ck-role">Sem função cadastrada</span>';
  return list.map((id) => { const r = GAMIFICATION_ROLES.find((x) => x.id === id); return `<span class="ck-role">${r ? r.emoji + " " + esc(r.label) : esc(id)}</span>`; }).join("");
}
const CHECK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" /></svg>';

// Bloco "capivara + nível + XP + barra" (também usado fora da aba, ex.: Meta individual).
function isSad() { return Date.now() < (me.sadUntil || 0); }
const hasGear = (gear) => PIECES.some((p) => gear?.[p.id]);
function gearLabel(gear) { return hasGear(gear) ? ". Peças: " + PIECES.filter((p) => gear[p.id]).map((p) => p.name).join(", ") : ""; }
function xpCard(totalXp, { compact = false, sad = isSad(), gear = me.gear } = {}) {
  const p = levelProgress(totalXp);
  return `<div class="ck-mascot${compact ? " is-compact" : ""} ck-mascot-l${p.level}">
    <div class="ck-mascot-art">${capivaraSVG(p.level, { size: compact ? 84 : hasGear(gear) ? 128 : 112, title: "Sua capivara: " + p.name + (sad ? " (triste)" : "") + gearLabel(gear), sad, gear })}</div>
    <div class="ck-mascot-main">
      <small class="ck-level-tag">NÍVEL ${p.level}</small>
      <b class="ck-level-name">${esc(p.name)}</b>
      <span class="ck-xp-total"><b data-ck-xp>${p.xp}</b> XP</span>
      <div class="ck-xp-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.percent}"><i style="width:${p.percent}%"></i></div>
      <small class="ck-xp-next">${p.next ? `Faltam ${p.toNext} XP para ${esc(p.next.name)}` : "Nível máximo. Ícone do Città!"}</small>
      ${sad ? '<small class="ck-sad-note">Sua capivara ficou triste com a penalidade. Em 24 horas ela volta a sorrir.</small>' : ""}
    </div>
  </div>`;
}

// =====================================================================
// Colaborador
// =====================================================================
const me = { employeeId: null, name: "", roles: [], templates: null, templatesAt: 0, items: [], missing: [], turn: null, workDay: "", totalXp: 0, levels: [], loading: false, loadedAt: 0, saving: new Set(), mounted: false };

export function mountEmployeeChecklist({ employeeId, profile }) {
  Object.assign(me, { employeeId, name: String(profile?.fullName || "").trim(), roles: Array.isArray(profile?.roles) ? profile.roles : [], items: [], missing: [], turn: null, loadedAt: 0, templates: null, saving: new Set(), mounted: true, sadUntil: 0, gear: null });
  const root = document.getElementById("employeeChecklist");
  if (!root) return;
  root.addEventListener("click", onEmployeeClick);
  root.addEventListener("submit", onEmployeeSubmit);
  const dev = document.getElementById("employeeDevelopment");
  if (dev && !dev.dataset.pushBound) {
    dev.dataset.pushBound = "1";
    dev.addEventListener("click", (e) => { const b = e.target.closest("[data-push-on],[data-push-off]"); if (b) onPushToggle(b.hasAttribute("data-push-on"), b); });
  }
  refreshEmployeeChecklist(true);
  showRecognitions();
  showPenalties();
}

// Chamado ao abrir a aba: recarrega no máximo a cada 20 s (economiza leituras).
export async function refreshEmployeeChecklist(force = false) {
  if (!me.mounted || me.loading) return;
  if (!force && Date.now() - me.loadedAt < 20000) { renderEmployee(); return; }
  me.loading = true;
  const root = document.getElementById("employeeChecklist");
  try {
    await loadEmployeeData();
    me.loadedAt = Date.now();
    renderEmployee();
    recordLevelUps();
  } catch (error) {
    console.error("RH Città - checklist:", error);
    if (root && !me.items.length) root.innerHTML = '<div class="emp-card"><p class="form-error">Não foi possível carregar seu checklist. Confira a internet e <button type="button" class="text-button" data-ck-retry>tente de novo</button>.</p></div>';
  } finally { me.loading = false; }
}

async function loadTemplates() {
  if (me.templates && Date.now() - me.templatesAt < 5 * 60000) return me.templates;
  const snap = await getDocs(query(collection(db, TEMPLATES), where("active", "==", true)));
  me.templates = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  me.templatesAt = Date.now();
  return me.templates;
}

async function loadXp() {
  const [prof, ups, gear] = await Promise.all([
    getDoc(doc(db, PROFILES, me.employeeId)).catch(() => null),
    getDocs(query(collection(db, LEVELUPS), where("employeeId", "==", me.employeeId))).catch(() => null),
    // Só enfeite: se a leitura falhar, a capivara aparece como estava.
    loadMyGear(me.employeeId).catch(() => null),
  ]);
  if (gear) me.gear = gear;
  me.totalXp = prof?.exists() ? Number(prof.data().totalXp) || 0 : 0;
  me.levels = ups ? ups.docs.map((d) => Number(d.data().level)) : me.levels;
}

async function loadEmployeeData() {
  const now = new Date();
  const today = workDayKeyAt(now);
  const yesterday = lastDays(today, 2)[1];
  const [templates, shiftSnap, entries] = await Promise.all([
    loadTemplates(),
    getDocs(query(collection(db, "shifts"), where("uid", "==", me.employeeId), where("date", "in", [today, yesterday]))),
    getDocs(query(collection(db, "time_entries"), where("employeeId", "==", me.employeeId), where("entryAt", ">=", Timestamp.fromDate(new Date(now.getTime() - 2 * 86400000)))))
      .then((s) => s.docs.map((d) => { const v = d.data(); return { id: d.id, entryAt: toDate(v.entryAt), exitAt: toDate(v.exitAt) }; }))
      .catch((e) => { console.warn("RH Città - checklist: ponto indisponível", e); return []; }),
    loadXp(),
  ]);
  const shifts = shiftSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  me.turn = pickTurn({ now, shifts, entries });
  me.workDay = me.turn?.workDay || today;
  if (me.turn?.source === "shift") {
    me.turn.label = shiftLabel(shifts.find((x) => x.id === me.turn.id));
  } else if (me.turn) me.turn.label = "Turno do ponto";

  const col = collection(db, ITEMS);
  const [daySnap, missSnap] = await Promise.all([
    getDocs(query(col, where("employeeId", "==", me.employeeId), where("workDay", "==", me.workDay))),
    getDocs(query(collection(db, MISSING), where("employeeId", "==", me.employeeId), where("workDay", "==", me.workDay))).catch(() => null),
  ]);
  me.missing = missSnap ? missSnap.docs.map((d) => ({ id: d.id, ...d.data() })) : [];
  const byId = new Map(daySnap.docs.map((d) => [d.id, { id: d.id, ...d.data() }]));
  const plan = planInstances({ templates, roles: me.roles, employeeId: me.employeeId, workDay: me.workDay, turn: me.turn, existingIds: new Set(byId.keys()) });
  if (plan.length) {
    const uid = auth.currentUser?.uid;
    const results = await Promise.allSettled(plan.map((p) => setDoc(doc(db, ITEMS, p.id), { ...p.data, createdAt: serverTimestamp(), createdBy: uid, updatedAt: serverTimestamp() })));
    results.forEach((r, i) => {
      if (r.status === "fulfilled") byId.set(plan[i].id, { id: plan[i].id, ...plan[i].data });
      else console.warn("RH Città - checklist: tarefa não criada (já existe em outro aparelho?)", plan[i].id, r.reason?.code || r.reason);
    });
    if (results.some((r) => r.status === "rejected")) {
      const again = await getDocs(query(col, where("employeeId", "==", me.employeeId), where("workDay", "==", me.workDay)));
      for (const d of again.docs) byId.set(d.id, { id: d.id, ...d.data() });
    }
  }
  me.items = [...byId.values()];
}

function visibleItems() { return currentItems(me.items, { workDay: me.workDay, turn: me.turn }); }
function updateBadge(pending) {
  const badge = document.getElementById("employeeChecklistBadge");
  if (badge) { badge.hidden = !pending; badge.textContent = pending ? String(pending) : ""; }
}

function missingBlock(it) {
  const mine = me.missing.filter((m) => m.turnId === (me.turn?.id || null) || m.itemId === it.id)
    .sort((a, b) => (toDate(a.createdAt)?.getTime() || 0) - (toDate(b.createdAt)?.getTime() || 0));
  return `<div class="ck-missing" data-ck-nocheck>
    <form class="ck-missing-form" data-ck-missing="${esc(it.id)}"><input name="name" maxlength="80" required minlength="2" placeholder="O que está faltando?" aria-label="Item faltante"><button type="submit" class="ck-missing-add" aria-label="Adicionar item faltante">+</button></form>
    ${mine.length ? `<ul class="ck-missing-list">${mine.map((m) => `<li><span>${esc(m.name)}</span><small class="ck-ms ck-ms-${esc(m.status || "open")}">${esc(MISSING_STATUS[m.status] || MISSING_STATUS.open)}</small></li>`).join("")}</ul>` : '<small class="ck-missing-empty">Nada registrado neste turno.</small>'}
  </div>`;
}

function itemCard(it) {
  const done = isDeclaredDone(it);
  const rejected = it.status === "cancelled";
  const saving = me.saving.has(it.id);
  const xp = Number(done ? it.xpAwarded ?? it.xpPoints : it.xpPoints) || 0;
  const at = esc(hourLabel(it.doneAt) || hourLabel(new Date()));
  let status = "";
  if (saving) status = '<p class="ck-status is-sync">⏳ Salvando…</p>';
  else if (it.status === "awaiting_review") {
    const gain = approvalGain(it);
    status = `<p class="ck-status is-wait">⏳ Feita às ${at} · aguardando aprovação${gain ? ` <b>(+${gain} XP)</b>` : ""}</p>`;
  } else if (it.status === "confirmed") status = `<p class="ck-status is-ok">✓ Aprovada${xp ? ` · <b>+${xp} XP</b>` : ""}</p>`;
  else if (done) status = `<p class="ck-status is-ok">✓ Feita às ${at}${xp ? ` · <b>+${xp} XP</b>` : ""}</p>`;
  else if (rejected) status = `<p class="ck-status is-no">✖ Não aprovada${it.correctionReason ? ": " + esc(it.correctionReason) : ""}${xpRemovedFrom(it) ? ` · <b>−${xpRemovedFrom(it)} XP</b>` : ""}</p>`;
  const locked = done || rejected;
  return `<article class="ck-item${done ? " is-done" : ""}${it.status === "awaiting_review" ? " is-wait" : ""}${rejected ? " is-locked" : ""}" data-ck-id="${esc(it.id)}">
    <button type="button" class="ck-check" aria-pressed="${done}" ${locked ? "disabled" : ""} aria-label="${done ? "Feita" : rejected ? "Não aprovada" : "Marcar como feita"}: ${esc(it.title)}">${rejected ? "✖" : CHECK_SVG}</button>
    <div class="ck-body">
      <div class="ck-title-row"><b>${esc(it.title)}</b>${xp && !done && !rejected && it.xpAwarded == null ? `<span class="ck-xp-chip">+${xp} XP</span>` : ""}</div>
      ${it.description ? `<p>${esc(it.description)}</p>` : ""}
      ${!done && it.status === "pending" && it.correctionReason ? `<p class="ck-status is-reopen">↩ O RH pediu para refazer: ${esc(it.correctionReason)}. Seu XP desta tarefa já está guardado.</p>` : ""}
      ${status}
      ${it.collectsMissing ? missingBlock(it) : ""}
    </div>
  </article>`;
}

function renderEmployee() {
  const root = document.getElementById("employeeChecklist");
  if (!root) return;
  const items = visibleItems();
  const p = progressOf(items);
  const g = groupItems(items);
  updateBadge(p.pending);
  const moments = CHECKLIST_MOMENTS.filter((m) => g[m.id].length);
  const list = !me.turn
    ? '<div class="emp-card ck-empty"><b>🕒 Sem turno agora</b><p>As tarefas aparecem quando você estiver escalado(a) para hoje ou bater o ponto.</p></div>'
    : !items.length
      ? '<div class="emp-card ck-empty"><b>Nenhuma tarefa para a sua função</b><p>Se isso não estiver certo, avise o RH para conferir sua função.</p></div>'
      : moments.map((m) => `<section class="ck-group"><h3><span>${m.emoji} ${esc(m.label)}</span><small>${progressOf(g[m.id]).done}/${progressOf(g[m.id]).total}</small></h3>${g[m.id].map(itemCard).join("")}</section>`).join("");
  root.innerHTML = `
    <div class="ck-hero">
      ${xpCard(me.totalXp)}
      <button type="button" class="ck-dev-link" data-go-dev>Meu desenvolvimento ›</button>
      <div class="ck-toast" id="ckToast" role="status" aria-live="polite" hidden></div>
    </div>
    <div class="emp-card ck-shift">
      <div class="ck-shift-top"><div><small>${esc(dayLabel(me.workDay))}</small><b>${esc(me.turn?.label || "Sem turno")}</b></div><div class="ck-roles">${rolesChips(me.roles)}</div></div>
      ${me.turn && p.total ? `<p class="ck-msg">${esc(headerMessage(p, true))}</p>
      <div class="ck-progress"><div class="ck-progress-bar"><i style="width:${p.percent}%"></i></div><b>${p.percent}%</b></div>
      <div class="ck-stats"><span class="is-done"><b>${p.done}</b> feita${p.done === 1 ? "" : "s"}</span><span class="is-pend"><b>${p.pending}</b> pendente${p.pending === 1 ? "" : "s"}</span></div>` : ""}
    </div>
    ${list}
    <details class="emp-card ck-history" id="ckHistory"><summary>📈 Meus últimos 7 dias</summary><div id="ckHistoryBody"><p class="muted">Carregando…</p></div></details>
    ${help("Como funciona", [
      "Toque na tarefa quando terminar. Ela fica marcada com o horário e vai para a aprovação do RH.",
      "O XP entra quando o RH aprovar. Se ele não aprovar, você vê o motivo na própria tarefa.",
      "Marque só o que você fez de verdade. Se o RH conferir e a tarefa não estiver feita, você perde os pontos dela: o dobro na 2ª vez em 30 dias e o triplo da 3ª em diante.",
      "Cada turno tem as suas tarefas, conforme a sua função. O que ficou pendente continua registrado.",
      "Com XP sua capivara evolui. Veja níveis, conquistas e histórico em Mais › Meu Desenvolvimento.",
      "XP é só reconhecimento. Não muda horas, pagamento, taxa de serviço nem bônus, e ninguém perde XP por atraso.",
      "Precisa de internet para marcar, igual ao ponto.",
    ])}`;
}

async function loadEmployeeHistory() {
  const body = document.getElementById("ckHistoryBody");
  if (!body) return;
  try {
    const days = lastDays(me.workDay || workDayKeyAt(new Date()), 7);
    const snap = await getDocs(query(collection(db, ITEMS), where("employeeId", "==", me.employeeId), where("workDay", "in", days)));
    const hist = historyByDay(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    body.innerHTML = hist.length ? hist.map((h) => `<div class="ck-hist-row"><span>${esc(dayLabel(h.day))}</span><div class="ck-mini"><i style="width:${h.progress.percent}%"></i></div><b>${h.progress.percent === 100 ? "🏅 " : ""}${h.progress.done}/${h.progress.total}</b></div>${h.pending.length ? `<small class="ck-hist-pend">Ficou pendente: ${h.pending.map((x) => esc(x.title)).join(", ")}</small>` : ""}`).join("") : '<p class="muted">Ainda sem histórico.</p>';
  } catch (e) { console.warn(e); body.innerHTML = '<p class="form-error">Não foi possível carregar o histórico.</p>'; }
}
// =====================================================================
// Meu Desenvolvimento (capivara, XP, níveis, conquistas e histórico) — tela própria
// =====================================================================
let devLoadedAt = 0, devLoading = false;
export async function refreshEmployeeDevelopment(force = false) {
  const root = document.getElementById("employeeDevelopment");
  if (!root || !me.employeeId || devLoading) return;
  if (!force && Date.now() - devLoadedAt < 20000 && root.dataset.ready) return;
  devLoading = true;
  try {
    const [, evSnap, upSnap] = await Promise.all([
      loadXp(),
      getDocs(query(collection(db, EVENTS), where("employeeId", "==", me.employeeId))),
      getDocs(query(collection(db, LEVELUPS), where("employeeId", "==", me.employeeId))),
    ]);
    const events = evSnap.docs.map((d) => d.data()).sort((a, b) => (toDate(b.createdAt)?.getTime() || 0) - (toDate(a.createdAt)?.getTime() || 0));
    const ups = new Map(upSnap.docs.map((d) => [Number(d.data().level), d.data()]));
    const cur = levelFor(me.totalXp).level;
    const tasksDone = events.filter((e) => e.eventType === "task_completed").length;
    root.innerHTML = `
      <div class="ck-hero ck-dev-hero">${xpCard(me.totalXp)}</div>
      ${pushCard()}
      <p class="ck-motto">“Aqui, ninguém precisa saber tudo. Mas todo mundo pode aprender alguma coisa nova e evoluir.”</p>
      <div class="emp-card ck-levels"><h3>Níveis da capivara</h3>
        <ol class="ck-level-path">${LEVELS.map((l) => `<li class="${l.level < cur ? "is-done" : l.level === cur ? "is-current" : "is-locked"}">
          <span class="ck-level-art">${capivaraSVG(l.level, { size: 56, title: l.name })}</span>
          <div><b>${l.level}. ${esc(l.name)}</b><small>${l.min.toLocaleString("pt-BR")} XP${l.level === cur ? " · você está aqui" : l.level < cur ? " · conquistado" : ""}</small></div>
        </li>`).join("")}</ol>
      </div>
      <div class="emp-card ck-achievements"><h3>Conquistas</h3>
        <div class="ck-medals">
          <div class="ck-medal${tasksDone ? "" : " is-locked"}"><span>✅</span><b>Primeira tarefa</b><small>${tasksDone ? tasksDone + " tarefa" + (tasksDone === 1 ? "" : "s") + " com XP" : "Conclua uma tarefa"}</small></div>
          ${LEVELS.filter((l) => l.level >= 2).map((l) => { const u = l.level <= cur ? ups.get(l.level) : null; return `<div class="ck-medal${u ? "" : " is-locked"}"><span>${l.level === 5 ? "🏆" : l.level === 4 ? "👑" : l.level === 3 ? "⭐" : "🎽"}</span><b>${esc(l.name)}</b><small>${u ? "em " + esc(dateTimeLabel(u.createdAt).slice(0, 5)) : l.min.toLocaleString("pt-BR") + " XP"}</small></div>`; }).join("")}
        </div>
      </div>
      <details class="emp-card ck-history" open><summary>⭐ Histórico de XP</summary>
        ${events.length ? events.slice(0, 50).map((e) => `<div class="ck-line"><span>${esc(e.eventType === "task_adjustment" ? "Ajuste do RH: " + (e.reason || "") : e.eventType === "punctuality" ? "⏰ Pontualidade" : e.eventType === "worked_hours" ? "⏱️ Horas trabalhadas" : e.eventType === "recognition" ? "🎁 Reconhecimento: " + (e.reason || "") : e.eventType === "training_bonus" ? "🔥 " + (e.reason || "XP turbinado") : e.eventType === "academy_lesson" ? "🎓 " + (e.reason || "Academia") : e.reason || "Tarefa")}</span><b class="${e.points < 0 ? "is-neg" : "is-pos"}">${e.points > 0 ? "+" : ""}${e.points} XP</b></div><small class="ck-hist-pend">${esc(dateTimeLabel(e.createdAt))}</small>${e.detail ? `<details class="ck-why"><summary>Entenda o desconto</summary>${penaltyExplanation(e, dayLabel).map((l) => `<p>${esc(l)}</p>`).join("")}</details>` : ""}`).join("") : '<p class="muted">Conclua tarefas do Checklist para ganhar seus primeiros XP.</p>'}
      </details>
      ${help("Sobre o XP", [
        "Você ganha XP quando o RH aprova as tarefas que você marcou no Checklist. Cada tarefa vale uma vez por turno.",
        "Chegou no horário? Bater a entrada até 19h10 (terça a sábado) vale +1 XP de pontualidade, uma vez por noite.",
        "Cada hora completa de trabalho vale +1 XP. Entra sozinho quando você registra a saída no Ponto (até 12 XP por turno).",
        "Ajudou além do combinado? Os chefes podem te enviar XP de reconhecimento.",
        "Cada aula aprovada na Academia Città também dá XP, uma vez por aula.",
        "Marcar como feita uma tarefa que não foi feita tira os pontos dela: o dobro na 2ª vez em 30 dias e o triplo da 3ª em diante. Só o RH pode tirar, sempre com justificativa.",
        "XP é reconhecimento: não muda pagamento, diária, taxa de serviço, bônus nem presença. Só você vê o seu.",
      ])}`;
    root.dataset.ready = "1";
    devLoadedAt = Date.now();
    recordLevelUps();
  } catch (e) {
    console.error(e);
    root.innerHTML = '<div class="emp-card"><p class="form-error">Não foi possível carregar seu desenvolvimento.</p></div>';
  } finally { devLoading = false; }
}

// Pontualidade: +1 XP ao bater a entrada no horário (ter–sáb até 19h10). Chamado pelo Ponto logo
// depois da entrada (e de novo ao abrir o Ponto com a entrada aberta, se a 1ª tentativa falhou).
// Evento com id fixo pela noite: se já existe, não soma de novo. As regras conferem o horário do
// servidor gravado na entrada. Devolve true só quando ESTA chamada deu o XP.
export async function awardPunctualityXp(employeeId, entry) {
  if (!entry || entry.source !== "employee") return false;
  const ev = punctualityEvent({ employeeId, entryId: entry.id, entryAt: entry.entryAt, actorUid: auth.currentUser?.uid || null });
  if (!ev) return false;
  const key = "rhCittaPontual:" + ev.id;
  try { if (localStorage.getItem(key)) return false; } catch (e) {}
  try {
    const gave = await runTransaction(db, async (tx) => {
      const evRef = doc(db, EVENTS, ev.id);
      if ((await tx.get(evRef)).exists()) return false;
      const profRef = doc(db, PROFILES, employeeId);
      const prof = await tx.get(profRef);
      const prev = prof.exists() ? Number(prof.data().totalXp) || 0 : 0;
      tx.set(evRef, { ...ev.data, createdAt: serverTimestamp() });
      tx.set(profRef, { employeeId, totalXp: prev + ev.data.points, lastEventId: ev.id, updatedAt: serverTimestamp() });
      return true;
    });
    try { localStorage.setItem(key, String(Date.now())); } catch (e) {}
    if (gave && me.employeeId === employeeId) { me.totalXp = (Number(me.totalXp) || 0) + ev.data.points; devLoadedAt = 0; }
    return gave;
  } catch (e) {
    console.warn("RH Città - XP de pontualidade não registrado", e);
    return false;
  }
}

// +1 XP por hora completa: o colaborador grava o evento depois que o ponto foi fechado (na saída,
// ou ao abrir o Ponto se o RH fechou o ponto ou a 1ª tentativa falhou). Id fixo por registro de
// ponto, então nunca soma duas vezes; as regras recalculam as horas com os horários do servidor.
// Devolve o total de XP que ESTA chamada deu (0 se nada novo).
export async function awardWorkedHoursXp(employeeId, entries = []) {
  let total = 0;
  for (const entry of hoursToClaim(entries, employeeId)) {
    const ev = workedHoursEvent({ employeeId, entry, actorUid: auth.currentUser?.uid || null });
    if (!ev) continue;
    const key = "rhCittaHoras:" + ev.id;
    try { if (localStorage.getItem(key)) continue; } catch (e) {}
    try {
      const gave = await runTransaction(db, async (tx) => {
        const evRef = doc(db, EVENTS, ev.id);
        if ((await tx.get(evRef)).exists()) return false;
        const profRef = doc(db, PROFILES, employeeId);
        const prof = await tx.get(profRef);
        const prev = prof.exists() ? Number(prof.data().totalXp) || 0 : 0;
        tx.set(evRef, { ...ev.data, createdAt: serverTimestamp() });
        tx.set(profRef, { employeeId, totalXp: prev + ev.data.points, lastEventId: ev.id, updatedAt: serverTimestamp() });
        return true;
      });
      try { localStorage.setItem(key, String(Date.now())); } catch (e) {}
      if (gave) {
        total += ev.data.points;
        if (me.employeeId === employeeId) { me.totalXp = (Number(me.totalXp) || 0) + ev.data.points; devLoadedAt = 0; }
      }
    } catch (e) {
      console.warn("RH Città - XP de horas não registrado", e);
    }
  }
  return total;
}

function toast(text) {
  const el = document.getElementById("ckToast");
  if (!el) return;
  el.textContent = text; el.hidden = false;
  el.classList.remove("is-in"); void el.offsetWidth; el.classList.add("is-in");
  clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 2200);
}
function burst(host) {
  if (!host || reducedMotion()) return;
  const layer = document.createElement("span");
  layer.className = "ck-burst"; layer.setAttribute("aria-hidden", "true");
  const colors = ["#d4a94f", "#f2d58a", "#ee4d2d", "#713c36", "#ff8a3d"];
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * 2 * i) / 12, d = 26 + Math.random() * 16;
    const s = document.createElement("i");
    s.style.cssText = `--x:${(Math.cos(a) * d).toFixed(0)}px;--y:${(Math.sin(a) * d).toFixed(0)}px;background:${colors[i % colors.length]}`;
    layer.append(s);
  }
  host.append(layer); setTimeout(() => layer.remove(), 900);
}
function confetti(count = 36) {
  if (reducedMotion()) return "";
  const colors = ["#d4a94f", "#f2d58a", "#ee4d2d", "#713c36", "#ffffff", "#ff8a3d"];
  return '<div class="ck-confetti" aria-hidden="true">' + Array.from({ length: count }, (_, i) => `<i style="--x:${((Math.random() * 2 - 1) * 170).toFixed(0)}px;--y:${(-(110 + Math.random() * 200)).toFixed(0)}px;--r:${Math.round(Math.random() * 720 - 360)}deg;--d:${(Math.random() * 0.35).toFixed(2)}s;background:${colors[i % colors.length]}"></i>`).join("") + "</div>";
}
function overlay(inner, label, sound = true) {
  const el = document.createElement("div");
  el.className = "ck-celebrate"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", label);
  el.innerHTML = inner;
  el.addEventListener("click", (e) => { if (e.target === el || e.target.closest("[data-ck-close]")) el.remove(); });
  document.querySelector(".emp-app")?.append(el);
  el.querySelector("[data-ck-close]")?.focus();
  if (sound) playPlim(inner.includes("ck-evolve") ? "nivel" : "conquista");
}
// Aviso de reconhecimento: mostra uma vez por envio (guardado no aparelho), só dos últimos 14 dias.
async function showRecognitions() {
  const key = "rhCittaRecognitionSeen:" + me.employeeId;
  let seen = [];
  try { seen = JSON.parse(localStorage.getItem(key) || "[]"); } catch (e) {}
  try {
    const snap = await getDocs(query(collection(db, EVENTS), where("employeeId", "==", me.employeeId), where("eventType", "==", "recognition")));
    const list = unseenRecognitions(snap.docs.map((d) => d.data()), seen);
    if (!list.length) return;
    try { localStorage.setItem(key, JSON.stringify([...seen, ...list.map((e) => e.idempotencyKey)].slice(-100))); } catch (e) {}
    const total = list.reduce((s, e) => s + (Number(e.points) || 0), 0);
    const first = me.name ? esc(me.name.split(" ")[0]) + ", v" : "V";
    overlay(`<div class="ck-celebrate-card">${confetti()}<div class="ck-trophy" aria-hidden="true">🎁</div><h3>${first}ocê recebeu +${total} XP!</h3>${list.map((e) => `<p class="ck-recog-reason">“${esc(e.reason)}”</p>`).join("")}<p>Valeu pela força! Isso é padrão Città! 🍷</p><button type="button" class="btn btn-dark emp-btn" data-ck-close>Valeu!</button></div>`, "XP de reconhecimento");
    devLoadedAt = 0;
  } catch (e) { console.warn("RH Città - reconhecimentos", e); }
}
// Aviso de penalidade: mesmo esquema, com o motivo que o RH escreveu. Sem festa e sem som.
async function showPenalties() {
  const key = "rhCittaPenaltySeen:" + me.employeeId;
  let seen = [];
  try { seen = JSON.parse(localStorage.getItem(key) || "[]"); } catch (e) {}
  try {
    const snap = await getDocs(query(collection(db, EVENTS), where("employeeId", "==", me.employeeId), where("eventType", "==", "task_adjustment")));
    const all = snap.docs.map((d) => d.data());
    me.sadUntil = sadUntil(all);
    if (isSad() && me.loadedAt) renderEmployee();
    const list = unseenPenalties(all, seen);
    if (!list.length) return;
    try { localStorage.setItem(key, JSON.stringify([...seen, ...list.map((e) => e.idempotencyKey)].slice(-100))); } catch (e) {}
    const total = -list.reduce((s, e) => s + (Number(e.points) || 0), 0);
    overlay(`<div class="ck-celebrate-card ck-penalty-card"><div class="ck-penalty-icon">${capivaraSVG(levelFor(me.totalXp).level, { size: 104, title: "Sua capivara triste", sad: true, gear: me.gear })}</div><h3>Você foi penalizado(a): −${total} XP</h3><ul>${list.map((e) => `<li><b>−${Math.abs(e.points)} XP</b>${penaltyExplanation(e, dayLabel).map((l) => `<span>${esc(l)}</span>`).join("")}</li>`).join("")}</ul><p>${esc(penaltyNextStep(Math.max(0, ...list.map((e) => Number(e.detail?.strike) || 0))))}</p><button type="button" class="btn btn-dark emp-btn" data-ck-close>Entendi</button></div>`, "Aviso de penalidade", false);
    devLoadedAt = 0;
  } catch (e) { console.warn("RH Città - penalidades", e); }
}
function celebrateTurn() {
  const key = celebrationKeyFor(me.employeeId, me.turn);
  try { if (localStorage.getItem(key)) return; localStorage.setItem(key, String(Date.now())); } catch (e) {}
  overlay(`<div class="ck-celebrate-card">${confetti()}<div class="ck-trophy" aria-hidden="true">🏆</div><h3>Turno completo!</h3><p>Você fechou todas as tarefas do turno. Isso é padrão Città! 🍷</p><button type="button" class="btn btn-dark emp-btn" data-ck-close>Fechar</button></div>`, "Turno completo");
}
// Evolução: grava um registro por nível no servidor (id fixo, uma vez só) e só comemora se
// esta gravação foi a que criou o registro. Atualizar a página ou abrir em outro aparelho não repete.
async function recordLevelUps() {
  const pending = levelsToRecord(me.totalXp, me.levels);
  if (!pending.length) return;
  let celebrated = 0;
  for (const level of pending) {
    try {
      await setDoc(doc(db, LEVELUPS, levelUpId(me.employeeId, level)), { employeeId: me.employeeId, level, totalXp: me.totalXp, createdAt: serverTimestamp() });
      me.levels.push(level);
      celebrated = level;
    } catch (e) { me.levels.push(level); console.warn("RH Città - evolução já registrada", level, e?.code || e); }
  }
  if (celebrated) { celebrateLevel(celebrated); devLoadedAt = 0; }
}
function celebrateLevel(level) {
  const info = LEVELS.find((l) => l.level === level) || LEVELS[0];
  overlay(`<div class="ck-celebrate-card ck-evolve">${confetti(44)}
    <small class="ck-level-tag">EVOLUÇÃO!</small>
    <div class="ck-evolve-art"><span class="ck-evolve-old">${capivaraSVG(Math.max(1, level - 1), { size: 110, gear: me.gear })}</span><span class="ck-evolve-new">${capivaraSVG(level, { size: 150, gear: me.gear })}</span></div>
    <h3>Sua capivara evoluiu!</h3>
    <p class="ck-evolve-level">Nível ${level}: <b>${esc(info.name)}</b> · Você conquistou uma nova medalha!</p>
    <p>${esc(CAPIVARA_LEVEL_TEXT[level] || "")} Continue assim!</p>
    <div class="ck-xp-bar is-evolve"><i style="width:100%"></i></div>
    <button type="button" class="btn btn-dark emp-btn" data-ck-close>Uhuul!</button></div>`, "Sua capivara evoluiu");
}

// Cartão "Avisos no celular" (Meu Desenvolvimento): XP e escala nova.
function pushCard(msg = "") {
  const st = pushState(me.employeeId);
  if (st === "escondido" || st === "sem-suporte") return '<div id="ckPushCard" hidden></div>';
  const body = {
    "ios-instalar": "<p>No iPhone, os avisos só chegam com o app instalado: no Safari, toque em Compartilhar › Adicionar à Tela de Início e abra o RH Città pelo ícone.</p>",
    bloqueado: "<p>Os avisos estão bloqueados neste celular. Para ligar, libere as notificações do RH Città nas configurações do aparelho.</p>",
    desligado: '<p>Receba um aviso no celular quando ganhar ou perder XP e quando tiver escala nova.</p><button type="button" class="btn btn-dark emp-btn" data-push-on>Ativar avisos</button>',
    ligado: '<p>Você recebe um aviso no celular quando ganhar ou perder XP e quando tiver escala nova.</p><button type="button" class="btn btn-outline emp-btn" data-push-off>Desligar avisos</button>',
  }[st];
  return `<div class="emp-card ck-push${st === "ligado" ? " is-on" : ""}" id="ckPushCard"><h3>🔔 Avisos no celular${st === "ligado" ? " ligados" : ""}</h3>${body}${msg ? `<small class="ck-push-msg" role="status">${esc(msg)}</small>` : ""}</div>`;
}
async function onPushToggle(on, btn) {
  const box = document.getElementById("ckPushCard");
  if (btn) { btn.disabled = true; btn.textContent = on ? "Ativando…" : "Desligando…"; }
  let msg = "";
  try {
    if (on) { await enablePush(me.employeeId); msg = "Pronto! Você vai receber os avisos neste celular."; }
    else { await disablePush(me.employeeId); msg = "Avisos desligados neste celular."; }
  } catch (e) {
    console.warn("RH Città - avisos de XP", e);
    msg = e?.message && !/^Firebase|messaging\//i.test(e.message) ? e.message : "Não foi possível agora. Tente de novo.";
  }
  if (box) box.outerHTML = pushCard(msg);
}

async function onEmployeeClick(event) {
  if (event.target.closest("[data-ck-retry]")) { refreshEmployeeChecklist(true); return; }
  const sum = event.target.closest("#ckHistory > summary");
  if (sum) {
    const box = sum.parentElement;
    setTimeout(() => { if (box.open) loadEmployeeHistory(); }, 0);
    return;
  }
  if (event.target.closest("[data-ck-nocheck]")) return;
  const card = event.target.closest("[data-ck-id]");
  if (!card) return;
  const item = me.items.find((i) => i.id === card.dataset.ckId);
  if (!item || item.status !== "pending" || me.saving.has(item.id)) return;
  if (navigator.onLine === false) { toast("Sem internet. Marque quando a conexão voltar."); return; }
  completeItem(item);
}

// Marcar como feita: a tarefa vai para "aguardando aprovação" (pending → awaiting_review).
// O XP NÃO entra aqui: só quando o RH aprova (approveItem). As regras não deixam o colaborador criar XP.
async function completeItem(item) {
  const wasComplete = shiftComplete(visibleItems(), me.turn);
  me.saving.add(item.id);
  const gain = item.xpAwarded != null ? 0 : Number(item.xpPoints) || 0;
  item.status = "awaiting_review"; item.doneAt = new Date();
  renderEmployee();
  const fresh = document.querySelector(`[data-ck-id="${CSS.escape(item.id)}"]`);
  fresh?.classList.add("ck-pop");
  burst(fresh?.querySelector(".ck-check"));
  toast(cheerFor(progressOf(visibleItems()).done) + (gain ? ` +${gain} XP quando o RH aprovar` : ""));
  const uid = auth.currentUser?.uid || null;
  try {
    await runTransaction(db, async (tx) => {
      const itemRef = doc(db, ITEMS, item.id);
      const itSnap = await tx.get(itemRef);
      const cur = itSnap.data();
      if (!cur || cur.status !== "pending") throw Object.assign(new Error("já concluída"), { code: "already-done" });
      tx.update(itemRef, { status: "awaiting_review", doneAt: serverTimestamp(), doneBy: uid, deviceDoneAt: Timestamp.now(), updatedAt: serverTimestamp() });
    });
    me.saving.delete(item.id);
    renderEmployee();
    if (!wasComplete && shiftComplete(visibleItems(), me.turn)) celebrateTurn();
  } catch (error) {
    console.error("RH Città - checklist: não salvou", error);
    me.saving.delete(item.id);
    if (error?.code === "already-done") { refreshEmployeeChecklist(true); return; }
    item.status = "pending"; delete item.doneAt;
    renderEmployee();
    toast(error?.code === "permission-denied" ? "Essa tarefa mudou. Atualizando…" : "Não foi possível salvar. Tente de novo.");
    if (error?.code === "permission-denied") refreshEmployeeChecklist(true);
  }
}

async function onEmployeeSubmit(event) {
  const form = event.target.closest("[data-ck-missing]");
  if (!form) return;
  event.preventDefault();
  const name = cleanMissingName(form.elements.name.value);
  if (name.length < 2) { form.elements.name.focus(); return; }
  if (navigator.onLine === false) { toast("Sem internet. Registre quando a conexão voltar."); return; }
  const btn = form.querySelector("button"); btn.disabled = true;
  const data = { employeeId: me.employeeId, employeeName: me.name.slice(0, 100), name, workDay: me.workDay, turnSource: me.turn?.source || null, turnId: me.turn?.id || null, itemId: form.dataset.ckMissing, status: "open", createdBy: auth.currentUser?.uid || null };
  try {
    const ref = doc(collection(db, MISSING));
    await setDoc(ref, { ...data, createdAt: serverTimestamp() });
    me.missing.push({ id: ref.id, ...data, createdAt: new Date() });
    renderEmployee();
    toast("Anotado! O RH já pode ver.");
    document.querySelector(`[data-ck-missing="${CSS.escape(data.itemId)}"] input`)?.focus();
  } catch (e) { console.error(e); btn.disabled = false; toast("Não foi possível registrar. Tente de novo."); }
}

// Resumo de XP/capivara para outras telas (ex.: "Meta individual"). Lê só o próprio saldo.
export async function renderXpSummary(container, employeeId) {
  if (!container || !employeeId) return;
  try {
    const prof = await getDoc(doc(db, PROFILES, employeeId));
    container.innerHTML = xpCard(prof.exists() ? Number(prof.data().totalXp) || 0 : 0, { compact: true, sad: employeeId === me.employeeId && isSad() });
  } catch (e) { console.warn(e); container.innerHTML = ""; }
}

// =====================================================================
// RH — Checklists
// =====================================================================
const adm = { tab: "hoje", employees: [], templates: [], editingId: null, day: "", missingFilter: "open" };

function activeEmployees() { return adm.employees.filter((e) => e.status === "active").sort((a, b) => String(a.fullName || "").localeCompare(String(b.fullName || ""), "pt-BR")); }
function empName(id) { return adm.employees.find((e) => e.id === id)?.fullName || "Colaborador"; }
function logEntry(action, extra = {}) { return { action, by: auth.currentUser?.uid || "", at: Timestamp.now(), ...extra }; }
function failMessage(e) { return e?.code === "permission-denied" ? "Sem permissão: publique as regras novas do Firestore." : "Não foi possível salvar."; }
function missingRulesMessage(error) {
  return error?.code === "permission-denied"
    ? '<p class="form-error">Sem permissão. Publique as regras novas do Firestore (veja docs/CHECKLIST-MVP.md).</p>'
    : '<p class="form-error">Não foi possível carregar.</p>';
}

export async function renderChecklistAdmin(content) {
  adm.day = workDayKeyAt(new Date());
  content.innerHTML = `<div class="welcome-row"><div><div class="eyebrow">PADRÃO DE OPERAÇÃO</div><h1>Checklists</h1><p class="muted">Tarefas de cada turno por função. A equipe marca no celular, na aba Checklist, e ganha XP quando você aprova.</p></div></div>
    <nav class="ck-admin-tabs" role="tablist">
      <button type="button" data-ck-tab="hoje" class="is-active">Hoje</button>
      <button type="button" data-view="compras">🛒 Compras <i id="ckMissingCount" hidden></i></button>
      <button type="button" data-ck-tab="tarefas">Tarefas</button>
      <button type="button" data-ck-tab="xp">XP e níveis</button>
      <button type="button" data-ck-tab="retirar">Retirar XP</button>
      <button type="button" data-ck-tab="historico">Histórico</button>
    </nav>
    <div id="ckAdminBody"><p class="muted">Carregando…</p></div>`;
  content.querySelector(".ck-admin-tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-ck-tab]"); if (b) showAdminTab(b.dataset.ckTab); });
  const body = content.querySelector("#ckAdminBody");
  body.addEventListener("click", onAdminClick);
  body.addEventListener("submit", onAdminSubmit);
  body.addEventListener("change", onAdminChange);
  body.addEventListener("input", (e) => { const t = e.target; if (t.name === "custom" && ["ckSendXp", "ckRemoveXp"].includes(t.form?.id) && t.value) t.form.querySelectorAll("input[name=points]").forEach((r) => { r.checked = false; }); });
  try { adm.employees = (await getDocs(collection(db, "employees"))).docs.map((d) => ({ id: d.id, ...d.data() })); } catch (e) { console.warn(e); }
  await seedTemplatesOnce();
  refreshMissingCount();
  showAdminTab("hoje");
}

// Cria as 12 tarefas iniciais uma única vez (marca em app_settings/checklist).
async function seedTemplatesOnce() {
  try {
    const flag = await getDoc(doc(db, "app_settings", "checklist"));
    if (flag.exists() && flag.data().seeded) return;
    const existing = await getDocs(query(collection(db, TEMPLATES), limit(1)));
    const uid = auth.currentUser?.uid;
    if (existing.empty) {
      const batch = writeBatch(db);
      STARTER_TEMPLATES.forEach((s, i) => {
        batch.set(doc(db, TEMPLATES, "inicial-" + String(i + 1).padStart(2, "0")), { ...cleanTemplate(s), archived: false, createdAt: serverTimestamp(), createdBy: uid, updatedAt: serverTimestamp(), updatedBy: uid, history: [logEntry("create", { note: "modelo inicial" })] });
      });
      await batch.commit();
    }
    await setDoc(doc(db, "app_settings", "checklist"), { seeded: true, seededAt: serverTimestamp(), seededBy: uid }, { merge: true });
  } catch (e) { console.warn("RH Città - modelos iniciais do checklist:", e?.code || e); }
}

async function refreshMissingCount() {
  try {
    const snap = await getDocs(query(collection(db, MISSING), where("status", "==", "open")));
    const el = document.getElementById("ckMissingCount");
    if (el) { el.hidden = !snap.size; el.textContent = String(snap.size); }
  } catch (e) { console.warn(e); }
}

function showAdminTab(tab) {
  adm.tab = tab;
  document.querySelectorAll("[data-ck-tab]").forEach((b) => b.classList.toggle("is-active", b.dataset.ckTab === tab));
  const body = document.getElementById("ckAdminBody");
  if (!body) return;
  body.innerHTML = '<p class="muted">Carregando…</p>';
  ({ hoje: renderToday, faltantes: renderMissing, tarefas: renderTemplates, xp: renderXpAdmin, retirar: renderRemoveXpAdmin, historico: renderHistory }[tab] || renderToday)();
}

// --- Hoje: por data, turno, pessoa e função ---
async function renderToday() {
  const body = document.getElementById("ckAdminBody");
  try {
    const [itemsSnap, shiftsSnap, reviewSnap, cancelledSnap, flagSnap] = await Promise.all([
      getDocs(query(collection(db, ITEMS), where("workDay", "==", adm.day))),
      getDocs(query(collection(db, "shifts"), where("date", "==", adm.day))),
      getDocs(query(collection(db, ITEMS), where("status", "==", "awaiting_review"))),
      getDocs(query(collection(db, ITEMS), where("status", "==", "cancelled"))),
      getDoc(doc(db, "app_settings", "checklist")),
    ]);
    adm.cancelled = cancelledSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const alerts = talkAlerts(adm.cancelled, flagSnap.data()?.talked);
    const queue = reviewQueue(reviewSnap.docs.map((d) => ({ id: d.id, ...d.data() })), adm.employees);
    adm.queue = queue;
    const items = itemsSnap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((i) => i.type === "shift");
    const shifts = shiftsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const rows = adminDayRows({ items, employees: adm.employees, shiftsToday: shifts });
    const roleFilter = adm.roleFilter || "";
    const visible = roleFilter ? rows.filter((r) => (adm.employees.find((e) => e.id === r.employeeId)?.roles || []).includes(roleFilter)) : rows;
    const turnLabel = (it) => { if (it.turnSource === "shift") { const s = shifts.find((x) => x.id === it.turnId); return s ? "Escala " + s.start + (s.end ? "–" + s.end : "") : "Escala"; } return "Turno do ponto"; };
    body.innerHTML = `${talkBlock(alerts)}${reviewBlock(queue)}<div class="panel ck-admin-panel">
      <div class="panel-heading ck-admin-head"><div><div class="eyebrow">NOITE DE TRABALHO</div><h2>${esc(dayLabel(adm.day))}</h2></div>
        <div class="ck-admin-filters"><input type="date" id="ckDay" value="${esc(adm.day)}" aria-label="Escolher dia"><select id="ckRoleFilter" aria-label="Filtrar por função"><option value="">Todas as funções</option>${GAMIFICATION_ROLES.map((r) => `<option value="${r.id}" ${roleFilter === r.id ? "selected" : ""}>${r.emoji} ${esc(r.label)}</option>`).join("")}</select></div></div>
      <div class="ck-kpis"><div><b>${visible.filter((r) => r.state === "complete").length}</b><small>concluíram</small></div><div><b>${visible.filter((r) => r.state === "pending").length}</b><small>com pendências</small></div><div><b>${visible.filter((r) => r.state === "not_started").length}</b><small>não abriram</small></div><div><b>${items.filter(isDeclaredDone).length}/${items.filter((i) => i.status !== "cancelled").length}</b><small>tarefas feitas</small></div></div>
      ${visible.length ? visible.map((r) => {
        const emp = adm.employees.find((e) => e.id === r.employeeId);
        const turns = [...new Set(r.items.map(turnLabel))];
        return `<details class="ck-row ck-row-${r.state}"><summary><span class="ck-row-name">${r.state === "complete" ? "✅" : r.state === "pending" ? "🟠" : "⚪"} ${esc(r.name)}<small>${esc(rolesLabel((emp?.roles || []).length ? emp.roles : ["—"]))}${turns.length ? " · " + esc(turns.join(", ")) : ""}</small></span><span class="ck-mini"><i style="width:${r.progress.percent}%"></i></span><b>${r.items.length ? r.progress.done + "/" + r.progress.total : "—"}</b></summary>
          ${r.state === "not_started" ? '<p class="muted">Escalado(a), mas ainda não abriu o checklist.</p>' : r.items.sort((a, b) => (a.order || 0) - (b.order || 0)).map((it) => `<div class="ck-line"><span>${{ done: "✅", confirmed: "✅", awaiting_review: "⏳", cancelled: "✖" }[it.status] || "⬜"} ${esc(it.title)}</span><small>${it.status === "done" || it.status === "confirmed" ? (it.status === "confirmed" ? "aprovada" : "feita") + " " + esc(hourLabel(it.doneAt)) + (it.xpAwarded ? " · +" + it.xpAwarded + " XP" : "") : it.status === "awaiting_review" ? "feita " + esc(hourLabel(it.doneAt)) + " · para aprovar" : esc(it.status === "cancelled" ? "não aprovada" + (xpRemovedFrom(it) ? " · −" + xpRemovedFrom(it) + " XP" : "") : "pendente")}</small></div>${it.correctionReason ? `<small class="ck-hist-pend">Correção do RH: ${esc(it.correctionReason)}</small>` : ""}${it.status === "done" || it.status === "confirmed" ? `<div class="ck-fix"><button type="button" class="text-button" data-ck-reopen="${esc(it.id)}">Reabrir</button><button type="button" class="text-button" data-ck-undone="${esc(it.id)}">Não foi feita${falseMarkLoss(it) ? " (tirar " + lossLabel(it) + ")" : ""}</button></div>` : ""}`).join("")}
        </details>`;
      }).join("") : '<p class="muted">Ninguém escalado nem com checklist neste dia.</p>'}
    </div>`;
  } catch (e) { console.error(e); body.innerHTML = missingRulesMessage(e); }
}

// --- Aprovação: o XP só entra quando o RH aprova a tarefa marcada pelo colaborador ---
function reviewBlock(queue) {
  if (!queue.length) return '<div class="panel ck-approve is-empty"><b>✓ Nada para aprovar</b><small>Quando alguém marcar uma tarefa, ela aparece aqui.</small></div>';
  const total = queue.reduce((s, q) => s + q.items.length, 0);
  return `<div class="panel ck-approve" id="ckApprove"><div class="ck-approve-top"><div><div class="eyebrow">PARA APROVAR</div><h2>${total} tarefa${total === 1 ? "" : "s"}</h2></div><small>O XP só entra quando você aprova. Marcou e não fez? Toque em ✕ para tirar XP.</small></div>
    ${queue.map((q) => `<div class="ck-approve-person">
      <div class="ck-approve-head"><div><b>${esc(q.name)}</b><small>${q.items.length} tarefa${q.items.length === 1 ? "" : "s"}${q.xp ? " · +" + q.xp + " XP" : ""}</small></div><button type="button" class="btn btn-dark ck-approve-all" data-ck-approve-all="${esc(q.employeeId)}">${q.items.length > 1 ? "✓ Aprovar todas" : "✓ Aprovar"}</button></div>
      ${q.items.map((it) => `<div class="ck-approve-item"><div><span>${esc(it.title)}</span><small>${esc(dayLabel(it.workDay))} · feita ${esc(hourLabel(it.doneAt))}${approvalGain(it) ? " · +" + approvalGain(it) + " XP" : ""}</small></div><div class="ck-approve-btns"><button type="button" class="ck-yes" data-ck-approve="${esc(it.id)}" aria-label="Aprovar: ${esc(it.title)}">✓</button><button type="button" class="ck-no" data-ck-reject="${esc(it.id)}" aria-label="Não aprovar: ${esc(it.title)}">✕</button></div></div>${rejectForm(it)}`).join("")}
    </div>`).join("")}
  </div>`;
}

// 3ª vez em 30 dias: a gestão precisa conversar. Some com "Já conversei" e volta se repetir.
function talkBlock(alerts) {
  return alerts.map((a) => `<div class="panel ck-talk" role="alert"><div><b>⚠️ Converse com ${esc(empName(a.employeeId))}</b><small>${a.strike}ª vez em ${STRIKE_WINDOW_DAYS} dias que marca como feita uma tarefa que não fez.</small></div><button type="button" class="btn btn-outline" data-ck-talked="${esc(a.employeeId)}">Já conversei</button></div>`).join("");
}
function lossLabel(it) {
  const strike = strikeFor(it, adm.cancelled);
  return falseMarkLoss(it, strike) + " XP" + (strike > 1 ? ` · ${strike}ª vez` : "");
}
// Abre no ✕: motivo + escolha entre tirar XP (marcou e não fez) ou só não aprovar.
// O 1º botão, desligado, impede que o Enter do teclado escolha pela pessoa.
function rejectForm(it) {
  return `<form class="ck-no-form" data-ck-no-form="${esc(it.id)}" hidden>
    <label>Motivo (a pessoa vê)<input name="reason" maxlength="200" minlength="5" required placeholder="Ex.: as mesas não foram limpas"></label>
    <button type="submit" disabled hidden></button>
    <div>${falseMarkLoss(it) ? `<button type="submit" class="btn btn-dark" value="undone">Não fez: tirar ${lossLabel(it)}</button>` : ""}<button type="submit" class="btn btn-outline" value="reject">Só não aprovar</button></div>
  </form>`;
}

// O XP turbinado (servidor) pode somar no mesmo saldo entre a leitura e a gravação; aí as regras recusam. Lê de novo e repete.
async function approveItem(itemId) {
  for (let left = 2; ; left--) {
    try { return await approveItemOnce(itemId); }
    catch (e) { if (e?.code !== "permission-denied" || !left) throw e; await new Promise((r) => setTimeout(r, 500)); }
  }
}
// Aprova uma tarefa: status "confirmed" + evento de XP (id fixo) + saldo somado, numa transação.
async function approveItemOnce(itemId) {
  const uid = auth.currentUser?.uid || null;
  await runTransaction(db, async (tx) => {
    const ref = doc(db, ITEMS, itemId);
    const snap = await tx.get(ref);
    const cur = snap.data();
    if (!cur || cur.status !== "awaiting_review") throw Object.assign(new Error("mudou"), { code: "changed" });
    const counted = cur.xpAwarded != null;
    const ev = counted ? null : taskCompletedEvent({ ...cur, id: itemId }, uid, { approvedBy: uid });
    let profRef = null, prev = 0;
    if (ev) {
      profRef = doc(db, PROFILES, cur.employeeId);
      const prof = await tx.get(profRef);
      prev = prof.exists() ? Number(prof.data().totalXp) || 0 : 0;
    }
    tx.update(ref, { status: "confirmed", approvedAt: serverTimestamp(), approvedBy: uid, xpAwarded: counted ? cur.xpAwarded : Number(cur.xpPoints) || 0, updatedAt: serverTimestamp() });
    if (ev) {
      tx.set(doc(db, EVENTS, ev.id), { ...ev.data, createdAt: serverTimestamp() });
      tx.set(profRef, { employeeId: cur.employeeId, totalXp: prev + ev.data.points, lastEventId: ev.id, updatedAt: serverTimestamp() });
    }
  });
}
// "Aprovar todas" de uma pessoa: uma transação por tarefa (o saldo só aceita um evento por vez).
async function approveAll(employeeId, button) {
  const list = (adm.queue || []).find((q) => q.employeeId === employeeId)?.items || [];
  if (button) { button.disabled = true; button.textContent = "Aprovando…"; }
  let fails = 0;
  for (const it of list) {
    try { await approveItem(it.id); } catch (e) { if (e?.code !== "changed") { fails++; console.error(e); } }
  }
  if (fails) alert(`${fails} tarefa${fails === 1 ? "" : "s"} não ${fails === 1 ? "foi aprovada" : "foram aprovadas"}. Tente de novo.`);
}

// Correção de conclusão: sempre com motivo, guardado na própria tarefa (corrections).
// "Reabrir" volta para pendente e mantém o XP já ganho (não soma de novo quando refizer).
// "Não foi feita" (undone) cancela e tira XP: o que a tarefa deu, se deu, mais os pontos dela
// (dobro na 2ª vez em 30 dias, triplo da 3ª em diante; ver strikeFor em xp.mjs).
// "Só não aprovar" (reject) cancela sem desconto; só devolve o XP que a tarefa já tinha dado.
// O desconto é um evento de ajuste auditável, na mesma transação, e nunca deixa o saldo negativo.
async function correctItem(itemId, mode, givenReason = null) {
  const ask = { reopen: "Motivo para reabrir a tarefa:", undone: "Motivo (a tarefa não foi feita, a pessoa perde XP e vê este motivo):" }[mode];
  const reason = (givenReason ?? prompt(ask) ?? "").trim();
  if (!reason) return false;
  if (reason.length < 5) { alert("Escreva um motivo com pelo menos 5 letras."); return false; }
  const uid = auth.currentUser?.uid || null;
  // Vezes anteriores lidas de novo agora, para valer mesmo com a tela aberta há tempo.
  let before = [];
  if (mode === "undone") {
    const owner = (await getDoc(doc(db, ITEMS, itemId))).data()?.employeeId || "";
    before = (await getDocs(query(collection(db, ITEMS), where("employeeId", "==", owner), where("status", "==", "cancelled")))).docs.map((d) => d.data());
  }
  await runTransaction(db, async (tx) => {
    const ref = doc(db, ITEMS, itemId);
    const snap = await tx.get(ref);
    const cur = snap.data();
    const allowed = { reject: ["awaiting_review"], undone: ["awaiting_review", "done", "confirmed"], reopen: ["done", "confirmed"] }[mode];
    if (!cur || !allowed.includes(cur.status)) throw Object.assign(new Error("mudou"), { code: "changed" });
    const status = mode === "reopen" ? "pending" : "cancelled";
    const entry = { action: mode, from: cur.status, to: status, reason, by: uid, at: Timestamp.now() };
    let ev = null; let profRef = null; let total = 0;
    const strike = mode === "undone" ? strikeFor(cur, before) : 0;
    if (strike && Number(cur.xpPoints) > 0) entry.strike = strike;
    const loss = mode === "undone" ? falseMarkLoss(cur, strike) : mode === "reject" ? Number(cur.xpAwarded) || 0 : 0;
    if (loss > 0) {
      profRef = doc(db, PROFILES, cur.employeeId);
      const prof = await tx.get(profRef);
      const prev = prof.exists() ? Number(prof.data().totalXp) || 0 : 0;
      const removed = lossWithinBalance(loss, prev);
      total = prev - removed;
      entry.xpRemoved = removed;
      if (removed) ev = adjustmentEvent({ employeeId: cur.employeeId, points: -removed, reason: (mode === "undone" ? (strike > 1 ? `Tarefa não feita (${strike}ª vez em ${STRIKE_WINDOW_DAYS} dias): ` : "Tarefa não feita: ") : "Tarefa não aprovada: ") + String(cur.title || "").slice(0, 60) + " · " + reason, actorUid: uid, nonce: Date.now().toString(36) });
      // Dados para o app explicar o desconto ao colaborador (penaltyExplanation).
      if (ev && entry.strike) ev.data.detail = { title: String(cur.title || "Tarefa").slice(0, 100), workDay: cur.workDay || "", reason: reason.slice(0, 200), points: Number(cur.xpPoints) || 0, refunded: Number(cur.xpAwarded) || 0, strike };
    }
    tx.update(ref, { status, correctedBy: uid, correctionReason: reason.slice(0, 200), corrections: [...(cur.corrections || []), entry], updatedAt: serverTimestamp() });
    if (ev) {
      tx.set(doc(db, EVENTS, ev.id), { ...ev.data, createdAt: serverTimestamp() });
      tx.set(profRef, { employeeId: cur.employeeId, totalXp: total, lastEventId: ev.id, updatedAt: serverTimestamp() });
    }
  });
  return true;
}

// --- Faltantes da cozinha ---
async function renderMissing() {
  const body = document.getElementById("ckAdminBody");
  try {
    const f = adm.missingFilter;
    const snap = f === "all"
      ? await getDocs(query(collection(db, MISSING), where("workDay", "in", lastDays(workDayKeyAt(new Date()), 14))))
      : await getDocs(query(collection(db, MISSING), where("status", "==", f)));
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (toDate(b.createdAt)?.getTime() || 0) - (toDate(a.createdAt)?.getTime() || 0));
    body.innerHTML = `<div class="panel ck-admin-panel"><div class="panel-heading ck-admin-head"><div><div class="eyebrow">LISTA DE REPOSIÇÃO</div><h2>Itens faltantes</h2></div>
      <select id="ckMissingFilter" aria-label="Filtrar"><option value="open" ${f === "open" ? "selected" : ""}>Novos</option><option value="aware" ${f === "aware" ? "selected" : ""}>Ciente</option><option value="provided" ${f === "provided" ? "selected" : ""}>Providenciados</option><option value="all" ${f === "all" ? "selected" : ""}>Todos (14 dias)</option></select></div>
      <p class="muted">A cozinha anota o que falta durante a conferência. Não é controle de estoque.</p>
      ${list.length ? list.map((m) => `<div class="ck-review"><div><b>${esc(m.name)}</b><small>${esc(m.employeeName || empName(m.employeeId))} · ${esc(dayLabel(m.workDay))} · ${esc(dateTimeLabel(m.createdAt))}</small></div>
        <div class="ck-review-actions"><span class="ck-ms ck-ms-${esc(m.status)}">${esc(MISSING_STATUS[m.status] || "")}</span>${m.status === "open" ? `<button type="button" class="btn btn-outline" data-ck-miss="${esc(m.id)}" data-status="aware">Ciente</button>` : ""}${m.status !== "provided" ? `<button type="button" class="btn btn-dark" data-ck-miss="${esc(m.id)}" data-status="provided">Providenciado</button>` : ""}</div></div>`).join("") : '<p class="muted">Nada por aqui.</p>'}
    </div>`;
  } catch (e) { console.error(e); body.innerHTML = missingRulesMessage(e); }
}
async function setMissingStatus(id, status) {
  await updateDoc(doc(db, MISSING, id), { status, statusAt: serverTimestamp(), statusBy: auth.currentUser?.uid, updatedAt: serverTimestamp(), log: arrayUnion(logEntry(status)) });
}

// --- Tarefas (modelos) ---
async function renderTemplates() {
  const body = document.getElementById("ckAdminBody");
  try { adm.templates = (await getDocs(collection(db, TEMPLATES))).docs.map((d) => ({ id: d.id, ...d.data() })); }
  catch (e) { console.error(e); body.innerHTML = missingRulesMessage(e); return; }
  const visible = adm.templates.filter((t) => !t.archived && t.type === "shift");
  const archived = adm.templates.filter((t) => t.archived);
  const groups = [...GAMIFICATION_ROLES.map((r) => ({ title: r.emoji + " " + r.label, list: visible.filter((t) => (t.roles || []).includes(r.id)) })), { title: "👥 Todos", list: visible.filter((t) => (t.roles || []).includes(ALL_ROLES)) }];
  body.innerHTML = `<div class="panel ck-admin-panel"><div class="panel-heading"><div><div class="eyebrow">CADASTRO</div><h2>Tarefas do turno</h2></div><button class="btn btn-dark" type="button" data-ck-new>+ Nova tarefa</button></div>
    <p class="muted">A função de cada pessoa vem de Equipe › Editar. Mudanças valem só para os próximos turnos: o que já foi gerado guarda o texto e o XP de quando foi criado.</p>
    ${templateForm()}
    ${visible.length ? "" : `<div class="ck-empty-admin"><p>Nenhuma tarefa ativa.</p><button class="btn btn-outline" type="button" data-ck-seed>Criar as ${STARTER_TEMPLATES.length} tarefas iniciais</button></div>`}
    ${groups.filter((g) => g.list.length).map((g) => `<h3 class="ck-admin-group">${esc(g.title)}</h3>${g.list.sort((a, b) => (a.order || 0) - (b.order || 0) || String(a.title).localeCompare(String(b.title), "pt-BR")).map((t, i, arr) => templateRow(t, i, arr)).join("")}`).join("")}
    ${archived.length ? `<details class="ck-archived"><summary>Arquivadas (${archived.length})</summary>${archived.map((t) => templateRow(t)).join("")}</details>` : ""}
  </div>`;
}
function templateRow(t, i = 0, arr = []) {
  return `<div class="ck-tpl${t.active ? "" : " is-off"}">
    <div><b>${esc(t.title)}</b><small>${esc(momentLabel(t.moment))} · ${Number(t.xpPoints) || 0} XP${(t.roles || []).length > 1 ? " · " + esc(rolesLabel(t.roles)) : ""}${t.collectsMissing ? " · 🧾 itens faltantes" : ""}${t.active ? "" : " · desativada"}</small></div>
    <div class="ck-tpl-actions">
      ${t.archived ? `<button type="button" class="text-button" data-ck-unarchive="${esc(t.id)}">Restaurar</button>` : `
      ${arr.length > 1 ? `<button type="button" class="text-button" data-ck-up="${esc(t.id)}" ${i === 0 ? "disabled" : ""} aria-label="Subir">↑</button><button type="button" class="text-button" data-ck-down="${esc(t.id)}" ${i === arr.length - 1 ? "disabled" : ""} aria-label="Descer">↓</button>` : ""}
      <button type="button" class="text-button" data-ck-edit="${esc(t.id)}">Editar</button>
      <button type="button" class="text-button" data-ck-dup="${esc(t.id)}">Duplicar</button>
      <button type="button" class="text-button" data-ck-toggle="${esc(t.id)}">${t.active ? "Desativar" : "Reativar"}</button>
      <button type="button" class="text-button ck-danger" data-ck-remove="${esc(t.id)}">Arquivar</button>`}
    </div></div>`;
}
function templateForm() {
  return `<form id="ckTplForm" class="ck-form" hidden>
    <label>Nome<input name="title" maxlength="100" required minlength="3" placeholder="Ex.: Repor vinhos nas geladeiras"></label>
    <label>Descrição / orientação<textarea name="description" rows="2" maxlength="400" placeholder="Opcional"></textarea></label>
    <fieldset class="ck-people"><legend>Função</legend><label><input type="checkbox" name="roles" value="${ALL_ROLES}"> Todos</label>${GAMIFICATION_ROLES.map((r) => `<label><input type="checkbox" name="roles" value="${r.id}"> ${r.emoji} ${esc(r.label)}</label>`).join("")}</fieldset>
    <div class="ck-form-row">
      <label>Momento<select name="moment">${CHECKLIST_MOMENTS.map((m) => `<option value="${m.id}">${m.emoji} ${esc(m.label)}</option>`).join("")}</select></label>
      <label>XP da tarefa (0 a ${XP_TASK_MAX})<input type="number" name="xpPoints" min="0" max="${XP_TASK_MAX}" value="10" required></label>
      <label>Ordem<input type="number" name="order" min="0" max="999" value="10"></label>
    </div>
    <div class="ck-form-row ck-checks">
      <label class="ck-check-label"><input type="checkbox" name="collectsMissing"> Permite registrar itens faltantes</label>
      <label class="ck-check-label"><input type="checkbox" name="active" checked> Ativa</label>
    </div>
    <p class="form-error" id="ckTplError" role="alert"></p>
    <button class="btn btn-dark" type="submit">Salvar tarefa</button> <button class="btn btn-outline" type="button" data-ck-form-cancel>Cancelar</button>
  </form>`;
}
function openTemplateForm(t = null, { duplicate = false } = {}) {
  const form = document.getElementById("ckTplForm");
  if (!form) return;
  adm.editingId = t && !duplicate ? t.id : null;
  form.hidden = false; form.reset();
  const el = form.elements;
  el.title.value = t ? (duplicate ? t.title + " (cópia)" : t.title).slice(0, 100) : "";
  el.description.value = t?.description || "";
  el.moment.value = t?.moment || "inicio";
  el.xpPoints.value = t ? Number(t.xpPoints) || 0 : 10;
  el.order.value = t ? (Number(t.order) || 0) + (duplicate ? 1 : 0) : 10;
  const roles = t?.roles || [];
  form.querySelectorAll('input[name="roles"]').forEach((i) => { i.checked = roles.includes(i.value); });
  el.collectsMissing.checked = t?.collectsMissing === true;
  el.active.checked = t ? t.active !== false : true;
  document.getElementById("ckTplError").textContent = "";
  form.scrollIntoView?.({ behavior: "smooth", block: "start" });
  el.title.focus();
}
async function saveTemplate(form) {
  const err = document.getElementById("ckTplError");
  const el = form.elements;
  const roles = [...form.querySelectorAll('input[name="roles"]:checked')].map((i) => i.value);
  if (!roles.length) { err.textContent = "Escolha a função (ou Todos)."; return; }
  const t = cleanTemplate({ title: el.title.value, description: el.description.value, type: "shift", moment: el.moment.value, roles, order: el.order.value, xpPoints: el.xpPoints.value, collectsMissing: el.collectsMissing.checked, active: el.active.checked, required: true });
  const errors = templateErrors(t);
  if (errors.length) { err.textContent = errors[0]; return; }
  const btn = form.querySelector('button[type="submit"]'); btn.disabled = true;
  try {
    const uid = auth.currentUser?.uid;
    if (adm.editingId) {
      const old = adm.templates.find((x) => x.id === adm.editingId) || {};
      const changed = Object.keys(t).filter((k) => JSON.stringify(old[k]) !== JSON.stringify(t[k]));
      await updateDoc(doc(db, TEMPLATES, adm.editingId), { ...t, updatedAt: serverTimestamp(), updatedBy: uid, history: arrayUnion(logEntry("edit", { fields: changed })) });
    } else {
      await setDoc(doc(collection(db, TEMPLATES)), { ...t, archived: false, createdAt: serverTimestamp(), createdBy: uid, updatedAt: serverTimestamp(), updatedBy: uid, history: [logEntry("create")] });
    }
    adm.editingId = null;
    renderTemplates();
  } catch (e) { console.error(e); err.textContent = failMessage(e); btn.disabled = false; }
}
async function seedTemplates(button) {
  button.disabled = true; button.textContent = "Criando…";
  const uid = auth.currentUser?.uid;
  try {
    const batch = writeBatch(db);
    STARTER_TEMPLATES.forEach((s) => batch.set(doc(collection(db, TEMPLATES)), { ...cleanTemplate(s), archived: false, createdAt: serverTimestamp(), createdBy: uid, updatedAt: serverTimestamp(), updatedBy: uid, history: [logEntry("create", { note: "modelo inicial" })] }));
    await batch.commit();
    renderTemplates();
  } catch (e) { console.error(e); button.disabled = false; button.textContent = "Tentar de novo"; }
}
async function patchTemplate(id, patch, action) {
  await updateDoc(doc(db, TEMPLATES, id), { ...patch, updatedAt: serverTimestamp(), updatedBy: auth.currentUser?.uid, history: arrayUnion(logEntry(action)) });
}
async function moveTemplate(id, dir) {
  const t = adm.templates.find((x) => x.id === id); if (!t) return;
  const role = (t.roles || [])[0];
  const peers = adm.templates.filter((x) => !x.archived && x.type === "shift" && (x.roles || []).includes(role)).sort((a, b) => (a.order || 0) - (b.order || 0) || String(a.title).localeCompare(String(b.title), "pt-BR"));
  const i = peers.findIndex((x) => x.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= peers.length) return;
  // Renumera de 10 em 10 e troca os dois de lugar.
  [peers[i], peers[j]] = [peers[j], peers[i]];
  const batch = writeBatch(db);
  peers.forEach((p, k) => { const order = (k + 1) * 10; if (p.order !== order) batch.update(doc(db, TEMPLATES, p.id), { order, updatedAt: serverTimestamp(), updatedBy: auth.currentUser?.uid, history: arrayUnion(logEntry("reorder", { order })) }); });
  await batch.commit();
}
// Excluir só sem histórico; com histórico, arquiva (some da lista e não gera mais).
async function removeTemplate(id) {
  const t = adm.templates.find((x) => x.id === id); if (!t) return;
  const used = await getDocs(query(collection(db, ITEMS), where("templateId", "==", id), limit(1)));
  if (used.empty) {
    if (!confirm(`"${t.title}" nunca foi usada. Excluir de vez?\n(OK = excluir, Cancelar = manter)`)) return;
    await deleteDoc(doc(db, TEMPLATES, id));
  } else {
    if (!confirm(`"${t.title}" já tem histórico. Ela será arquivada (sem apagar o que já foi feito).`)) return;
    await patchTemplate(id, { active: false, archived: true }, "archive");
  }
}

// --- XP e níveis ---
async function renderXpAdmin() {
  const body = document.getElementById("ckAdminBody");
  try {
    const snap = await getDocs(collection(db, PROFILES));
    const totals = new Map(snap.docs.map((d) => [d.id, Number(d.data().totalXp) || 0]));
    const people = activeEmployees().map((p) => ({ ...p, xp: totals.get(p.id) || 0 }));
    body.innerHTML = `<div class="panel ck-admin-panel"><div class="eyebrow">SÓ PARA O RH</div><h2>XP e nível de cada colaborador</h2>
      <p class="muted">A equipe vê só o próprio XP (sem ranking). XP não tem valor em dinheiro.</p>
      ${recognitionForm(people)}
      ${people.map((p) => { const l = levelFor(p.xp); return `<details class="ck-row ck-xp-row" data-ck-xp-emp="${esc(p.id)}"><summary><span class="ck-row-name"><span class="ck-xp-mini">${capivaraSVG(l.level, { size: 34 })}</span>${esc(p.fullName || "Sem nome")}<small>Nível ${l.level} · ${esc(l.name)}</small></span><span class="ck-mini"><i style="width:${levelProgress(p.xp).percent}%"></i></span><b>${p.xp} XP</b></summary><div class="ck-xp-detail"><p class="muted">Carregando…</p></div></details>`; }).join("") || '<p class="muted">Nenhum colaborador ativo.</p>'}
    </div>`;
  } catch (e) { console.error(e); body.innerHTML = missingRulesMessage(e); }
}
// Retirada de XP: exclusiva do RH, com motivo obrigatório e evento imutável no histórico.
async function renderRemoveXpAdmin() {
  const body = document.getElementById("ckAdminBody");
  try {
    const today = workDayKeyAt(new Date());
    const days = lastDays(today, 15).filter((day) => day < today);
    const [profiles, itemsSnap, eventsSnap] = await Promise.all([
      getDocs(collection(db, PROFILES)),
      getDocs(query(collection(db, ITEMS), where("workDay", "in", days))),
      getDocs(query(collection(db, EVENTS), where("eventType", "==", "task_adjustment"))),
    ]);
    const totals = new Map(profiles.docs.map((d) => [d.id, Number(d.data().totalXp) || 0]));
    const people = activeEmployees().map((p) => ({ ...p, xp: totals.get(p.id) || 0 }));
    const names = new Map(adm.employees.map((p) => [p.id, p.fullName || "Sem nome"]));
    const penalized = new Set(eventsSnap.docs.map((d) => d.data()).filter((e) => String(e.sourceId || "").startsWith("checklist-penalty-")).map((e) => String(e.sourceId).slice("checklist-penalty-".length)));
    const pending = itemsSnap.docs.map((d) => ({ id: d.id, ...d.data() }))
      .filter((it) => it.type === "shift" && it.status === "pending" && Number(it.xpPoints) > 0 && it.workDay < today && !penalized.has(it.id))
      .sort((a,b) => b.workDay.localeCompare(a.workDay) || String(names.get(a.employeeId)||"").localeCompare(String(names.get(b.employeeId)||""),"pt-BR"));
    body.innerHTML = `<div class="panel ck-admin-panel">
      <div class="eyebrow">SÓ PARA O RH</div><h2>Retirar XP</h2>
      <p class="muted">Você pode aplicar penalidades por tarefas não realizadas ou fazer uma retirada manual. XP não tem valor em dinheiro e não altera pagamentos, presença ou bônus.</p>
      <div class="ck-remove-warning" role="note"><b>⚠️ Atenção</b><span>Toda retirada fica registrada no histórico com responsável, data, quantidade e justificativa. Não é possível apagar o registro. O sistema impede penalizar a mesma tarefa duas vezes e não permite saldo negativo.</span></div>
      <section class="ck-remove-section">
        <div class="eyebrow">POR CHECKLIST</div><h3>Tarefas previstas e não realizadas</h3>
        <p class="muted">Tarefas pendentes de dias anteriores, dos últimos 14 dias. Selecione uma ou várias. O desconto usa os XP definidos em cada tarefa.</p>
        ${pending.length ? `<form id="ckChecklistPenalty" class="ck-check-penalty">
          <div class="ck-penalty-list">${pending.map(it=>`<label class="ck-penalty-item"><input type="checkbox" name="itemIds" value="${esc(it.id)}"><span><b>${esc(names.get(it.employeeId)||"Colaborador")}</b><small>${esc(dayLabel(it.workDay))} · ${esc(it.title||"Tarefa")}</small></span><strong>−${Number(it.xpPoints)} XP</strong></label>`).join("")}</div>
          <label>Justificativa da penalidade<textarea name="reason" rows="2" maxlength="160" minlength="5" required placeholder="Ex.: tarefa não realizada no turno."></textarea></label>
          <button class="btn btn-dark" type="submit">Aplicar penalidade às tarefas selecionadas</button>
          <p class="ck-send-msg" role="status" hidden></p>
        </form>` : '<p class="muted">Nenhuma tarefa pendente elegível nos últimos 14 dias. Tarefas já penalizadas não aparecem novamente.</p>'}
      </section>
      <section class="ck-remove-section">
        <div class="eyebrow">RETIRADA MANUAL</div><h3>Desconto avulso de XP</h3>
        <p class="muted">Para correções ou situações que não estejam ligadas a uma tarefa do checklist.</p>
        <form class="emp-card ck-send-xp ck-remove-xp" id="ckRemoveXp">
          <label>Colaborador<select name="employeeId" required><option value="">Selecione o colaborador…</option>${people.map((p) => `<option value="${esc(p.id)}">${esc(p.fullName || "Sem nome")} · ${p.xp} XP</option>`).join("")}</select></label>
          <label>Quantidade de XP a retirar</label>
          <div class="ck-chips" role="radiogroup" aria-label="Quantidade de XP a retirar">
            ${[5,10,20].map((n,i)=>`<label class="ck-chip"><input type="radio" name="points" value="${n}"${i===1?" checked":""}><span>-${n} XP</span></label>`).join("")}
            <label class="ck-chip-custom">ou<input name="custom" type="number" inputmode="numeric" min="1" max="${XP_ADJUST_MAX}" step="1" placeholder="outro" aria-label="Outro valor de XP">XP</label>
          </div>
          <label>Motivo do ajuste</label>
          <div class="ck-chips ck-chips-reason">
            ${["Não cumpriu combinado","Atraso sem justificativa","Abandono de tarefa","Conduta inadequada","Ajuste/correção"].map(r=>`<button type="button" class="ck-chip-btn" data-ck-reason="${esc(r)}">${esc(r)}</button>`).join("")}
          </div>
          <label>Justificativa obrigatória<textarea name="reason" rows="3" maxlength="180" minlength="5" required placeholder="Descreva o que aconteceu e por que o XP está sendo retirado."></textarea></label>
          <button class="btn btn-dark" type="submit">− Retirar XP</button>
          <p class="ck-send-msg" role="status" hidden></p>
        </form>
      </section>
      <h3>Saldo atual da equipe</h3>
      ${people.map(p=>`<div class="ck-line"><span>${esc(p.fullName||"Sem nome")}</span><b>${p.xp} XP</b></div>`).join("") || '<p class="muted">Nenhum colaborador ativo.</p>'}
    </div>`;
  } catch (e) { console.error(e); body.innerHTML = missingRulesMessage(e); }
}

// "Enviar XP": reconhecimento rápido quando alguém ajuda além do combinado.
function recognitionForm(people) {
  if (!people.length) return "";
  return `<form class="emp-card ck-send-xp" id="ckSendXp">
    <h3>🎁 Enviar XP</h3>
    <p class="muted">Para quem ajudou além do combinado. A pessoa recebe um aviso de parabéns.</p>
    <label>Para quem<select name="employeeId" required><option value="">Escolha…</option>${people.map((p) => `<option value="${esc(p.id)}">${esc(p.fullName || "Sem nome")}</option>`).join("")}</select></label>
    <div class="ck-chips" role="radiogroup" aria-label="Quanto XP">${RECOGNITION_POINTS.map((n, i) => `<label class="ck-chip"><input type="radio" name="points" value="${n}"${i === 1 ? " checked" : ""}><span>+${n} XP</span></label>`).join("")}<label class="ck-chip-custom">ou<input name="custom" type="number" inputmode="numeric" min="1" max="${XP_RECOGNITION_MAX}" step="1" placeholder="outro" aria-label="Outro valor de XP (1 a ${XP_RECOGNITION_MAX})">XP</label></div>
    <div class="ck-chips ck-chips-reason">${RECOGNITION_REASONS.map((r) => `<button type="button" class="ck-chip-btn" data-ck-reason="${esc(r)}">${esc(r)}</button>`).join("")}</div>
    <input name="reason" maxlength="120" minlength="5" required placeholder="Motivo (toque num acima ou escreva)" aria-label="Motivo">
    <button class="btn btn-dark" type="submit">Enviar XP</button>
    <p class="ck-send-msg" role="status" hidden></p>
  </form>`;
}
async function sendRecognition(employeeId, points, reason) {
  const ev = recognitionEvent({ employeeId, points, reason, actorUid: auth.currentUser?.uid, nonce: Date.now().toString(36) });
  if (!ev) throw Object.assign(new Error("inválido"), { code: "invalid" });
  await runTransaction(db, async (tx) => {
    const profRef = doc(db, PROFILES, employeeId);
    const prof = await tx.get(profRef);
    const prev = prof.exists() ? Number(prof.data().totalXp) || 0 : 0;
    tx.set(doc(db, EVENTS, ev.id), { ...ev.data, createdAt: serverTimestamp() });
    tx.set(profRef, { employeeId, totalXp: prev + ev.data.points, lastEventId: ev.id, updatedAt: serverTimestamp() });
  });
  return ev.data;
}
async function loadXpDetail(box) {
  const id = box.dataset.ckXpEmp;
  const out = box.querySelector(".ck-xp-detail");
  try {
    const snap = await getDocs(query(collection(db, EVENTS), where("employeeId", "==", id)));
    const list = snap.docs.map((d) => d.data()).sort((a, b) => (toDate(b.createdAt)?.getTime() || 0) - (toDate(a.createdAt)?.getTime() || 0));
    out.innerHTML = (list.slice(0, 30).map((e) => `<div class="ck-line"><span>${esc(e.eventType === "task_adjustment" ? "Ajuste: " + e.reason : e.eventType === "recognition" ? "🎁 " + e.reason : e.reason)}</span><small>${e.points > 0 ? "+" : ""}${e.points} XP · ${esc(dateTimeLabel(e.createdAt))}</small></div>`).join("") || '<p class="muted">Sem XP ainda.</p>')
      + `<form class="ck-reason ck-adjust" data-ck-adjust="${esc(id)}"><input name="points" type="number" min="-${XP_ADJUST_MAX}" max="${XP_ADJUST_MAX}" required placeholder="+/- XP" aria-label="Pontos"><input name="reason" maxlength="200" required minlength="5" placeholder="Justificativa da correção"><button class="btn btn-dark" type="submit">Corrigir XP</button></form>`;
  } catch (e) { console.error(e); out.innerHTML = missingRulesMessage(e); }
}
// Correção com justificativa: evento novo + saldo somado na mesma transação (regras conferem).
async function adjustXp(employeeId, points, reason, nonce = Date.now().toString(36)) {
  const ev = adjustmentEvent({ employeeId, points, reason, actorUid: auth.currentUser?.uid, nonce });
  if (!ev) throw Object.assign(new Error("inválido"), { code: "invalid" });
  await runTransaction(db, async (tx) => {
    const profRef = doc(db, PROFILES, employeeId);
    const prof = await tx.get(profRef);
    const prev = prof.exists() ? Number(prof.data().totalXp) || 0 : 0;
    const total = prev + ev.data.points;
    if (total < 0) throw Object.assign(new Error("negativo"), { code: "negative" });
    tx.set(doc(db, EVENTS, ev.id), { ...ev.data, createdAt: serverTimestamp() });
    tx.set(profRef, { employeeId, totalXp: total, lastEventId: ev.id, updatedAt: serverTimestamp() });
  });
}

// --- Histórico ---
async function renderHistory() {
  const body = document.getElementById("ckAdminBody");
  const people = historyPeopleOptions(activeEmployees());
  body.innerHTML = `<div class="panel ck-admin-panel"><div class="eyebrow">ÚLTIMOS 14 DIAS</div><h2>Histórico</h2>
    <div class="ck-form-row"><label>Ver<select id="ckHistMode">${HISTORY_MODES.map((m) => `<option value="${m.value}">${esc(m.label)}</option>`).join("")}</select></label>
      <label id="ckHistPersonWrap" hidden>Pessoa<select id="ckHistPerson">${people.length ? people.map((p) => `<option value="${esc(p.value)}">${esc(p.label)}</option>`).join("") : '<option value="">Nenhuma pessoa ativa</option>'}</select></label></div>
    <div id="ckHistOut"><p class="muted">Carregando…</p></div></div>`;
  loadAdminHistory("role");
}
function onHistoryFilter() {
  const mode = document.getElementById("ckHistMode")?.value || "role";
  const wrap = document.getElementById("ckHistPersonWrap");
  if (wrap) wrap.hidden = mode !== "person";
  if (mode !== "person") return loadAdminHistory("role");
  const id = document.getElementById("ckHistPerson")?.value;
  if (!id) { const out = document.getElementById("ckHistOut"); if (out) out.innerHTML = '<p class="muted">Nenhuma pessoa ativa.</p>'; return; }
  return loadAdminHistory(id);
}
async function loadAdminHistory(mode) {
  const out = document.getElementById("ckHistOut");
  if (!out) return;
  const days = lastDays(workDayKeyAt(new Date()), 14);
  try {
    if (mode === "role") {
      const snap = await getDocs(query(collection(db, ITEMS), where("workDay", "in", days)));
      const rows = historyByRole(snap.docs.map((d) => d.data()));
      out.innerHTML = rows.length ? rows.map((r) => `<div class="ck-hist-row"><span>${esc(r.role === ALL_ROLES ? "Todos" : roleLabel(r.role))}</span><div class="ck-mini"><i style="width:${r.progress.percent}%"></i></div><b>${r.progress.percent}%</b></div><small class="ck-hist-pend">${r.progress.done} de ${r.progress.total} tarefas feitas</small>`).join("") : '<p class="muted">Sem tarefas nesses dias.</p>';
    } else {
      const snap = await getDocs(query(collection(db, ITEMS), where("employeeId", "==", mode), where("workDay", "in", days)));
      const hist = historyByDay(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      out.innerHTML = hist.length ? hist.map((h) => `<details class="ck-row"><summary><span class="ck-row-name">${esc(dayLabel(h.day))}</span><span class="ck-mini"><i style="width:${h.progress.percent}%"></i></span><b>${h.progress.done}/${h.progress.total}</b></summary>${h.items.sort((a, b) => (a.order || 0) - (b.order || 0)).map((it) => `<div class="ck-line"><span>${it.status === "done" ? "✅" : it.status === "cancelled" ? "✖" : "⬜"} ${esc(it.title)}</span><small>${it.status === "done" ? "feita " + esc(dateTimeLabel(it.doneAt)) + (it.xpAwarded ? " · +" + it.xpAwarded + " XP" : "") : it.status === "cancelled" ? "cancelada" : "pendente"}</small></div>`).join("")}</details>`).join("") : '<p class="muted">Sem tarefas nesses dias.</p>';
    }
  } catch (e) { console.error(e); out.innerHTML = missingRulesMessage(e); }
}

// --- Eventos do painel ---
async function onAdminClick(event) {
  const t = event.target;
  const run = async (fn, after = renderTemplates) => { try { await fn(); await after(); } catch (e) { console.error(e); alert(failMessage(e)); } };
  if (t.closest("[data-ck-new]")) return openTemplateForm();
  if (t.closest("[data-ck-form-cancel]")) { const f = document.getElementById("ckTplForm"); if (f) f.hidden = true; adm.editingId = null; return; }
  const seed = t.closest("[data-ck-seed]"); if (seed) return seedTemplates(seed);
  const edit = t.closest("[data-ck-edit]"); if (edit) return openTemplateForm(adm.templates.find((x) => x.id === edit.dataset.ckEdit));
  const dup = t.closest("[data-ck-dup]"); if (dup) return openTemplateForm(adm.templates.find((x) => x.id === dup.dataset.ckDup), { duplicate: true });
  const tog = t.closest("[data-ck-toggle]"); if (tog) { const tp = adm.templates.find((x) => x.id === tog.dataset.ckToggle); return run(() => patchTemplate(tp.id, { active: !tp.active }, tp.active ? "deactivate" : "reactivate")); }
  const up = t.closest("[data-ck-up]"); if (up) return run(() => moveTemplate(up.dataset.ckUp, -1));
  const down = t.closest("[data-ck-down]"); if (down) return run(() => moveTemplate(down.dataset.ckDown, 1));
  const rem = t.closest("[data-ck-remove]"); if (rem) return run(() => removeTemplate(rem.dataset.ckRemove));
  const una = t.closest("[data-ck-unarchive]"); if (una) return run(() => patchTemplate(una.dataset.ckUnarchive, { archived: false }, "unarchive"));
  const reo = t.closest("[data-ck-reopen]"); if (reo) return run(() => correctItem(reo.dataset.ckReopen, "reopen"), renderToday);
  const und = t.closest("[data-ck-undone]"); if (und) return run(() => correctItem(und.dataset.ckUndone, "undone"), renderToday);
  const okAll = t.closest("[data-ck-approve-all]"); if (okAll) return run(() => approveAll(okAll.dataset.ckApproveAll, okAll), renderToday);
  const ok = t.closest("[data-ck-approve]"); if (ok) { ok.disabled = true; return run(() => approveItem(ok.dataset.ckApprove).catch((e) => { if (e?.code !== "changed") throw e; }), renderToday); }
  const no = t.closest("[data-ck-reject]"); if (no) { const f = no.closest(".ck-approve-item").nextElementSibling; f.hidden = !f.hidden; if (!f.hidden) f.elements.reason.focus(); return; }
  const talk = t.closest("[data-ck-talked]"); if (talk) { talk.disabled = true; return run(() => setDoc(doc(db, "app_settings", "checklist"), { talked: { [talk.dataset.ckTalked]: Date.now() } }, { merge: true }), renderToday); }
  const miss = t.closest("[data-ck-miss]"); if (miss) { miss.disabled = true; return run(() => setMissingStatus(miss.dataset.ckMiss, miss.dataset.status), async () => { refreshMissingCount(); await renderMissing(); }); }
  const chip = t.closest("[data-ck-reason]");
  if (chip) { const f = chip.closest("form"); f.elements.reason.value = chip.dataset.ckReason; f.querySelectorAll("[data-ck-reason]").forEach((b) => b.classList.toggle("is-on", b === chip)); return; }
  const xpSum = t.closest(".ck-xp-row > summary");
  if (xpSum) { const box = xpSum.parentElement; setTimeout(() => { if (box.open) loadXpDetail(box); }, 0); }
}
async function onAdminSubmit(event) {
  event.preventDefault();
  const form = event.target;
  if (form.id === "ckTplForm") return saveTemplate(form);
  if (form.dataset.ckNoForm) {
    const mode = event.submitter?.value;
    if (mode !== "undone" && mode !== "reject") return;
    const buttons = form.querySelectorAll("button[value]");
    buttons.forEach((b) => { b.disabled = true; });
    try { if (await correctItem(form.dataset.ckNoForm, mode, form.elements.reason.value)) await renderToday(); }
    catch (e) { console.error(e); if (e?.code === "changed") { alert("Esta tarefa já foi avaliada."); await renderToday(); } else alert(failMessage(e)); }
    finally { buttons.forEach((b) => { b.disabled = false; }); }
    return;
  }
  if (form.id === "ckMissedTasks") {
    const selectedIds = [...form.querySelectorAll('input[name="missedItem"]:checked')].map((el) => el.value);
    const selected = selectedIds.map((id) => (adm.missedItems || []).find((it) => it.id === id)).filter(Boolean);
    const msg = form.querySelector(".ck-send-msg");
    if (!selected.length) { msg.textContent = "Selecione pelo menos uma tarefa."; msg.hidden = false; return; }
    const total = selected.reduce((sum, it) => sum + (Number(it.xpPoints) || 0), 0);
    const names = selected.map((it) => "• " + (it.title || "Tarefa") + " — " + (Number(it.xpPoints) || 0) + " XP").join("\n");
    const confirmation = "Confirma retirar " + total + " XP de " + selected.length + " tarefa(s)?\n\n" + names + "\n\nA penalidade será registrada no histórico de cada colaborador e não poderá ser repetida para a mesma tarefa.";
    if (!confirm(confirmation)) return;
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true; btn.textContent = "Aplicando…";
    let applied = 0;
    const failures = [];
    for (const item of selected) {
      try { await penalizeMissedChecklistItem(item); applied++; }
      catch (e) {
        console.error(e);
        failures.push((item.title || "Tarefa") + ": " + (e?.code === "negative" ? "saldo insuficiente" : e?.code === "duplicate" ? "já penalizada" : failMessage(e)));
      }
    }
    await renderRemoveXpAdmin();
    const summary = applied + " tarefa(s) penalizada(s). O XP foi descontado conforme a pontuação de cada checklist.";
    alert(summary + (failures.length ? "\n\nNão aplicadas:\n" + failures.join("\n") : ""));
    return;
  }
  if (form.id === "ckChecklistPenalty") {
    const ids = [...form.querySelectorAll('input[name="itemIds"]:checked')].map((i) => i.value);
    const reason = form.elements.reason.value.trim();
    const msg = form.querySelector(".ck-send-msg");
    if (!ids.length) { msg.textContent = "Selecione pelo menos uma tarefa."; msg.hidden = false; msg.classList.add("is-error"); return; }
    if (reason.length < 5) { form.elements.reason.focus(); return; }
    const summary = ids.map(id => {
      const el = [...form.querySelectorAll('input[name="itemIds"]')].find(x => x.value === id)?.closest(".ck-penalty-item");
      return (el?.querySelector("b")?.textContent || "") + " — " + (el?.querySelector("small")?.textContent || "");
    }).join("\n");
    if (!confirm(`Confirma aplicar penalidade em ${ids.length} tarefa(s)?\n\n${summary}\n\nMotivo: ${reason}\n\nCada tarefa será penalizada uma única vez.`)) return;
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true; btn.textContent = "Aplicando…";
    let ok = 0, failed = 0;
    for (const id of ids) {
      try {
        const snap = await getDoc(doc(db, ITEMS, id));
        const it = snap.exists() ? snap.data() : null;
        if (!it || it.status !== "pending" || it.workDay >= workDayKeyAt(new Date()) || Number(it.xpPoints) <= 0) { failed++; continue; }
        const taskReason = `Checklist não realizado: ${String(it.title || "Tarefa").slice(0,70)} · ${reason}`.slice(0,200);
        await adjustXp(it.employeeId, -Number(it.xpPoints), taskReason, "checklist-penalty-" + id);
        ok++;
      } catch (e) { console.warn("Falha ao penalizar tarefa", id, e); failed++; }
    }
    alert(`Concluído: ${ok} penalidade(s) aplicada(s)${failed ? `; ${failed} não aplicada(s) (saldo insuficiente, tarefa alterada ou já penalizada)` : ""}.`);
    await renderRemoveXpAdmin();
    return;
  }
  if (form.id === "ckRemoveXp") {
    const employeeId = form.elements.employeeId.value;
    const custom = form.elements.custom.value.trim();
    const points = custom ? Math.round(Number(custom)) : Number(form.elements.points.value);
    const reason = form.elements.reason.value.trim();
    const msg = form.querySelector(".ck-send-msg");
    if (!employeeId) { form.elements.employeeId.focus(); return; }
    if (!Number.isInteger(points) || points < 1 || points > XP_ADJUST_MAX) {
      msg.textContent = `Digite uma quantidade entre 1 e ${XP_ADJUST_MAX} XP.`; msg.hidden = false; msg.classList.add("is-error"); form.elements.custom.focus(); return;
    }
    if (reason.length < 5) { msg.textContent = "A justificativa é obrigatória (mínimo de 5 caracteres)."; msg.hidden = false; form.elements.reason.focus(); return; }
    const confirmation = `Confirma retirar ${points} XP de ${empName(employeeId)}?\\n\\nMotivo: ${reason}\\n\\nO registro ficará no histórico e não poderá ser apagado.`;
    if (!confirm(confirmation)) return;
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true; btn.textContent = "Retirando…";
    try {
      await adjustXp(employeeId, -points, "Retirada de XP · " + reason.slice(0, 180));
      await renderRemoveXpAdmin();
      const m = document.querySelector("#ckRemoveXp .ck-send-msg");
      if (m) { m.textContent = `✓ ${points} XP retirados de ${empName(employeeId)}.`; m.hidden = false; }
    } catch (e) {
      console.error(e);
      btn.disabled = false; btn.textContent = "− Retirar XP";
      msg.textContent = e?.code === "negative" ? "O saldo não pode ficar negativo. Reduza a quantidade." : failMessage(e);
      msg.hidden = false; msg.classList.add("is-error");
    }
    return;
  }
  if (form.id === "ckSendXp") {
    const employeeId = form.elements.employeeId.value;
    const custom = form.elements.custom.value.trim();
    const points = custom ? Math.round(Number(custom)) : Number(form.elements.points.value);
    const reason = form.elements.reason.value.trim();
    const msg = form.querySelector(".ck-send-msg");
    if (!employeeId) { form.elements.employeeId.focus(); return; }
    if (!Number.isFinite(points) || points < 1 || points > XP_RECOGNITION_MAX) {
      msg.textContent = `Digite de 1 a ${XP_RECOGNITION_MAX} XP.`; msg.hidden = false; msg.classList.add("is-error"); form.elements.custom.focus(); return;
    }
    if (reason.length < 5) { form.elements.reason.focus(); return; }
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true; btn.textContent = "Enviando…";
    try {
      await sendRecognition(employeeId, points, reason);
      await renderXpAdmin();
      const m = document.querySelector("#ckSendXp .ck-send-msg");
      if (m) { m.textContent = `✓ +${points} XP enviados para ${empName(employeeId)}.`; m.hidden = false; }
    } catch (e) {
      console.error(e);
      btn.disabled = false; btn.textContent = "Enviar XP";
      msg.textContent = failMessage(e); msg.hidden = false; msg.classList.add("is-error");
    }
    return;
  }
  if (form.dataset.ckAdjust) {
    const points = Math.round(Number(form.elements.points.value));
    const reason = form.elements.reason.value.trim();
    if (!points || reason.length < 5) { form.elements.reason.focus(); return; }
    if (!confirm(`${points > 0 ? "Somar" : "Tirar"} ${Math.abs(points)} XP de ${empName(form.dataset.ckAdjust)}?\nMotivo: ${reason}`)) return;
    form.querySelector("button").disabled = true;
    try { await adjustXp(form.dataset.ckAdjust, points, reason); renderXpAdmin(); }
    catch (e) { console.error(e); alert(e?.code === "negative" ? "O saldo não pode ficar negativo." : failMessage(e)); form.querySelector("button").disabled = false; }
  }
}
async function onAdminChange(event) {
  const t = event.target;
  if (t.form?.id === "ckSendXp" && t.name === "points") { t.form.elements.custom.value = ""; return; }
  if (t.form?.id === "ckMissedTasks" && t.name === "missedItem") {
    const selected = [...t.form.querySelectorAll('input[name="missedItem"]:checked')];
    const total = selected.reduce((sum, el) => sum + (Number((adm.missedItems || []).find((it) => it.id === el.value)?.xpPoints) || 0), 0);
    const label = document.getElementById("ckMissedSelected");
    if (label) label.textContent = selected.length ? selected.length + " tarefa(s) · " + total + " XP a retirar" : "Nenhuma tarefa selecionada";
    const btn = t.form.querySelector('button[type="submit"]');
    if (btn) { btn.disabled = !selected.length; btn.textContent = selected.length ? "− Aplicar penalidade (" + selected.length + ")" : "− Aplicar penalidade de XP"; }
    return;
  }
  if (t.id === "ckDay") { adm.day = t.value || workDayKeyAt(new Date()); return renderToday(); }
  if (t.id === "ckRoleFilter") { adm.roleFilter = t.value; return renderToday(); }
  if (t.id === "ckMissingFilter") { adm.missingFilter = t.value; return renderMissing(); }
  if (t.id === "ckHistMode" || t.id === "ckHistPerson") return onHistoryFilter();
}
