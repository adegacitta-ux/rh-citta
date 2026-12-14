// Meu Checklist — MVP: tarefas por turno (diárias e contínuas já previstas no modelo, desligadas).
// Funções puras, sem Firebase: geração idempotente das tarefas, escolha do turno,
// progresso e resumos do painel. Testadas em checklist.test.mjs.
// O checklist é só operacional e motivacional: nada aqui mexe em ponto, horas, pagamento,
// taxa de serviço, bônus ou elegibilidade.
import { workDayKeyAt } from "./clock.mjs";
import { GAMIFICATION_ROLES, ALL_ROLES, normalizeRoles } from "./gamification.mjs";
import { cleanTaskXp, XP_DEFAULT_TASK } from "./xp.mjs";

// Modalidades ligadas nesta etapa. Para ligar diária/contínua no futuro, basta incluir aqui
// (a geração, os ids e as regras já conhecem "daily"; "continuous" é atribuída pelo RH).
export const ENABLED_TYPES = ["shift"];

export const CHECKLIST_TYPES = [
  { id: "shift", label: "Por turno", short: "Turno", emoji: "🔁" },
  { id: "daily", label: "Diária", short: "Diária", emoji: "📅" },
  { id: "continuous", label: "Contínua", short: "Contínua", emoji: "📌" },
];
export const CHECKLIST_MOMENTS = [
  { id: "inicio", label: "Antes de começar", emoji: "🌅" },
  { id: "durante", label: "Durante o turno", emoji: "⚡" },
  { id: "fim", label: "Antes de encerrar", emoji: "🌙" },
];
// Estados de uma tarefa. Desde 12/12 o colaborador marca e a tarefa fica "awaiting_review";
// o XP só entra quando o RH aprova ("confirmed"). "done" é das tarefas antigas (XP na hora).
// Recusada pelo RH = "cancelled" com motivo.
export const CHECKLIST_STATUS = {
  pending: "Pendente",
  done: "Concluída",
  awaiting_review: "Aguardando aprovação",
  confirmed: "Aprovada",
  cancelled: "Não aprovada",
};
export const ITEM_ID_RE = /^[A-Za-z0-9-]+$/;
const TYPE_IDS = new Set(CHECKLIST_TYPES.map((t) => t.id));
const MOMENT_IDS = new Set(CHECKLIST_MOMENTS.map((m) => m.id));

export function typeLabel(id) { return CHECKLIST_TYPES.find((t) => t.id === id)?.label || ""; }
export function momentLabel(id) { return CHECKLIST_MOMENTS.find((m) => m.id === id)?.label || ""; }
export function statusLabel(status) { return CHECKLIST_STATUS[status] || CHECKLIST_STATUS.pending; }

// Declarada pelo colaborador (feita) x conferida pelo responsável: são coisas diferentes.
export function isDeclaredDone(item) {
  return item?.status === "done" || item?.status === "awaiting_review" || item?.status === "confirmed";
}
export function isOpen(item) { return item?.status === "pending" || item?.status === "awaiting_review"; }

// Próximo estado quando o colaborador toca em "feito": sempre vai para a aprovação do RH.
export function completionStatus(item) {
  if (!item || item.status !== "pending") return null;
  return "awaiting_review";
}
// XP que a aprovação vai somar (0 se a tarefa já tinha XP de antes de ser reaberta).
export function approvalGain(item) {
  if (!item || item.status !== "awaiting_review" || item.xpAwarded != null) return 0;
  return Math.max(0, Number(item.xpPoints) || 0);
}

// Fila de aprovação do RH: tarefas marcadas e ainda não avaliadas, por pessoa.
export function reviewQueue(items = [], employees = []) {
  const names = new Map(employees.map((e) => [e.id, e.fullName || e.name || "Colaborador"]));
  const byEmp = new Map();
  for (const it of items) {
    if (!it || it.status !== "awaiting_review") continue;
    if (!byEmp.has(it.employeeId)) byEmp.set(it.employeeId, []);
    byEmp.get(it.employeeId).push(it);
  }
  const at = (i) => (i.doneAt?.toMillis ? i.doneAt.toMillis() : i.doneAt instanceof Date ? i.doneAt.getTime() : 0);
  return [...byEmp.entries()].map(([employeeId, list]) => {
    list.sort((a, b) => String(a.workDay).localeCompare(String(b.workDay)) || (Number(a.order) || 0) - (Number(b.order) || 0) || at(a) - at(b));
    return { employeeId, name: names.get(employeeId) || "Colaborador", items: list, xp: list.reduce((s, i) => s + approvalGain(i), 0) };
  }).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

// Limpa um modelo de tarefa antes de salvar (os mesmos limites valem nas regras do Firestore).
export function cleanTemplate(input = {}) {
  const title = String(input.title || "").trim().replace(/\s+/g, " ").slice(0, 100);
  const description = String(input.description || "").trim().slice(0, 400);
  const type = TYPE_IDS.has(input.type) ? input.type : "shift";
  const moment = type === "shift" ? (MOMENT_IDS.has(input.moment) ? input.moment : "inicio") : "";
  let roles = Array.isArray(input.roles) ? input.roles : [];
  roles = roles.includes(ALL_ROLES) ? [ALL_ROLES] : normalizeRoles(roles);
  if (!roles.length) roles = [ALL_ROLES];
  const order = Math.max(0, Math.min(999, Math.round(Number(input.order)) || 0));
  return {
    title,
    description,
    type,
    moment,
    roles,
    order,
    xpPoints: input.xpPoints === undefined ? XP_DEFAULT_TASK : cleanTaskXp(input.xpPoints),
    collectsMissing: input.collectsMissing === true,
    required: input.required !== false,
    active: input.active !== false,
  };
}
export function templateErrors(t) {
  const errors = [];
  if (!t.title || t.title.length < 3) errors.push("Escreva o nome da tarefa (pelo menos 3 letras).");
  return errors;
}

// A tarefa vale para quem tem pelo menos uma das funções dela (ou para todos).
export function templateAppliesTo(template, roles) {
  const tRoles = Array.isArray(template?.roles) ? template.roles : [];
  if (tRoles.includes(ALL_ROLES)) return true;
  const mine = new Set(normalizeRoles(roles));
  return tRoles.some((r) => mine.has(r));
}
export function rolesLabel(roles) {
  const list = Array.isArray(roles) ? roles : [];
  if (!list.length || list.includes(ALL_ROLES)) return "Todos";
  return list.map((id) => GAMIFICATION_ROLES.find((r) => r.id === id)?.label || id).join(", ");
}

// --- Datas no fuso de São Paulo (Brasil sem horário de verão desde 2019: UTC−3) ---
export function workDayOf(date) { return workDayKeyAt(date); }
function dayStartUtc(dayKey) { return Date.parse(dayKey + "T00:00:00-03:00"); }
function hhmmToMinutes(value) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(value || ""));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
// Janela da escala em minutos desde 00:00 do dia da escala (fim depois da meia-noite soma 24 h).
export function shiftWindow(shift) {
  const start = hhmmToMinutes(shift?.start);
  if (start == null) return null;
  let end = hhmmToMinutes(shift?.end);
  if (end == null) end = start + 6 * 60;
  if (end <= start) end += 24 * 60;
  return { start, end };
}
// Escala sem horário (comum no "Um dia" e no "Fixo no mês"): vale a noite inteira, das 00h até as 06h do dia seguinte.
function turnWindow(shift) { return shiftWindow(shift) || { start: 0, end: 30 * 60 }; }
function minutesInto(dayKey, date) { return (date.getTime() - dayStartUtc(dayKey)) / 60000; }

function usableShift(s, workDay) {
  return s && s.date === workDay && s.status !== "cancelled" && s.responseStatus !== "declined" && s.id;
}

// Escolhe o turno atual do colaborador. Retorna {source:"shift"|"entry", id, workDay, label} ou null.
// 1) Ponto aberto: a escala daquela noite mais próxima da entrada; sem escala, a própria entrada.
// 2) Sem ponto aberto: a escala de hoje cuja janela (3 h antes até 2 h depois) inclui agora;
//    senão a próxima escala do dia; senão a última que já passou.
// 3) Sem escala: a última entrada de ponto da noite (para as tarefas de encerramento continuarem visíveis).
export function pickTurn({ now = new Date(), shifts = [], entries = [] } = {}) {
  const openEntry = entries
    .filter((e) => e && e.entryAt instanceof Date && !e.exitAt && now - e.entryAt < 16 * 3600000 && e.entryAt <= now)
    .sort((a, b) => b.entryAt - a.entryAt)[0];
  if (openEntry) {
    const wd = workDayKeyAt(openEntry.entryAt);
    const at = minutesInto(wd, openEntry.entryAt);
    const candidates = shifts.filter((s) => usableShift(s, wd));
    if (candidates.length) {
      const best = candidates.sort((a, b) => Math.abs(turnWindow(a).start - at) - Math.abs(turnWindow(b).start - at))[0];
      return turnFromShift(best, wd);
    }
    return { source: "entry", id: openEntry.id, workDay: wd, label: "Turno do ponto" };
  }
  const wd = workDayKeyAt(now);
  const at = minutesInto(wd, now);
  const todays = shifts.filter((s) => usableShift(s, wd))
    .sort((a, b) => turnWindow(a).start - turnWindow(b).start);
  if (todays.length) {
    const inside = todays.find((s) => { const w = turnWindow(s); return at >= w.start - 180 && at <= w.end + 120; });
    if (inside) return turnFromShift(inside, wd);
    const next = todays.find((s) => turnWindow(s).start > at);
    return turnFromShift(next || todays[todays.length - 1], wd);
  }
  const lastEntry = entries
    .filter((e) => e && e.entryAt instanceof Date && workDayKeyAt(e.entryAt) === wd)
    .sort((a, b) => b.entryAt - a.entryAt)[0];
  if (lastEntry) return { source: "entry", id: lastEntry.id, workDay: wd, label: "Turno do ponto" };
  return null;
}
function turnFromShift(shift, workDay) {
  return { source: "shift", id: shift.id, workDay, label: shiftLabel(shift) };
}
export function shiftLabel(shift) {
  if (!shift?.start) return "Escala de hoje";
  return "Escala " + shift.start + (shift.end ? "–" + shift.end : "");
}

// --- Identificadores estáveis (idempotência). As regras do Firestore remontam o mesmo id. ---
export function dailyItemId(templateId, employeeId, workDay) {
  return "d_" + templateId + "_" + employeeId + "_" + workDay;
}
export function shiftItemId(templateId, employeeId, turn) {
  return "t_" + templateId + "_" + employeeId + "_" + (turn.source === "shift" ? "s" : "e") + turn.id;
}

// Monta os documentos que faltam criar para o colaborador agora. Nunca recria um id que já existe,
// nunca apaga nada e não gera tarefa de turno quando não há turno.
export function planInstances({ templates = [], roles = [], employeeId, workDay, turn = null, existingIds = new Set(), enabledTypes = ENABLED_TYPES }) {
  const out = [];
  if (!employeeId || !workDay) return out;
  const seen = new Set();
  for (const t of templates) {
    if (!t || !t.id || t.active !== true || t.archived === true) continue;
    if (!enabledTypes.includes(t.type)) continue;
    if (!templateAppliesTo(t, roles)) continue;
    let id, extra;
    if (t.type === "daily") {
      id = dailyItemId(t.id, employeeId, workDay);
      extra = { turnSource: null, turnId: null };
    } else if (t.type === "shift") {
      if (!turn) continue;
      id = shiftItemId(t.id, employeeId, turn);
      extra = { turnSource: turn.source, turnId: turn.id };
    } else continue; // contínuas são atribuídas pelo RH
    if (seen.has(id) || existingIds.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      data: {
        templateId: t.id,
        employeeId,
        type: t.type,
        title: t.title,
        description: t.description || "",
        moment: t.moment || "",
        roles: t.roles,
        order: Number.isInteger(t.order) ? t.order : 0,
        xpPoints: Number.isInteger(t.xpPoints) ? t.xpPoints : 0,
        collectsMissing: t.collectsMissing === true,
        required: t.required === true,
        workDay,
        ...extra,
        status: "pending",
      },
    });
  }
  return out;
}

// Itens que aparecem na tela agora: turno atual + diárias de hoje + contínuas em aberto
// (e as contínuas resolvidas hoje, para o colaborador ver o "feito").
export function currentItems(items = [], { workDay, turn }) {
  return items.filter((it) => {
    if (it.type === "daily") return it.workDay === workDay && it.status !== "cancelled";
    // Turno: as recusadas pelo RH continuam visíveis (com o motivo), mas não contam no progresso.
    if (it.type === "shift") return !!turn && it.turnSource === turn.source && it.turnId === turn.id;
    if (it.type === "continuous") return isOpen(it) || (it.doneDay === workDay && it.status !== "cancelled");
    return false;
  });
}

export function groupItems(items = []) {
  const g = { inicio: [], durante: [], fim: [], daily: [], continuous: [] };
  for (const it of items) {
    if (it.type === "shift") (g[it.moment] || g.durante).push(it);
    else if (it.type === "daily") g.daily.push(it);
    else if (it.type === "continuous") g.continuous.push(it);
  }
  const order = (a, b) => (Number(a.order) || 0) - (Number(b.order) || 0) || String(a.title).localeCompare(String(b.title), "pt-BR");
  for (const k of Object.keys(g)) g[k].sort(order);
  g.continuous.sort((a, b) => String(a.dueDate || "9999").localeCompare(String(b.dueDate || "9999")));
  return g;
}

// Indicadores. Canceladas não contam. "Aguardando conferência" conta como feita pelo colaborador,
// mas aparece separada para não ser confundida com conferida.
export function progressOf(items = []) {
  const list = items.filter((i) => i && i.status !== "cancelled");
  const total = list.length;
  const done = list.filter(isDeclaredDone).length;
  const awaiting = list.filter((i) => i.status === "awaiting_review").length;
  const confirmed = list.filter((i) => i.status === "confirmed").length;
  const pending = total - done;
  const percent = total ? Math.round((done / total) * 100) : 0;
  return { total, done, pending, awaiting, confirmed, percent };
}
export function shiftComplete(items = [], turn) {
  if (!turn) return false;
  const mine = items.filter((i) => i.type === "shift" && i.turnId === turn.id && i.status !== "cancelled");
  return mine.length > 0 && mine.every(isDeclaredDone);
}
export function celebrationKeyFor(employeeId, turn) {
  return "rhCittaChecklistDone:" + employeeId + ":" + (turn ? turn.source + turn.id : "");
}

export function isOverdue(item, today) {
  return item?.type === "continuous" && item.status === "pending" && !!item.dueDate && item.dueDate < today;
}

const CHEERS = ["Mandou bem!", "Boa! ✨", "Isso aí!", "Mais uma! 💪", "Arrasou!", "Show!"];
export function cheerFor(n) { return CHEERS[Math.abs(Number(n) || 0) % CHEERS.length]; }
export function headerMessage(p, hasTurn) {
  if (!p.total) return hasTurn ? "Vamos fazer um ótimo turno!" : "Tudo tranquilo por aqui.";
  if (p.percent >= 100) return "Checklist completo. Que turno! 🎉";
  if (p.percent >= 75) return "Falta pouquinho!";
  if (p.percent >= 40) return "Ótimo ritmo, continua assim!";
  return "Vamos fazer um ótimo turno!";
}

// --- Painel do RH ---
// Uma linha por pessoa: escaladas hoje (mesmo sem abrir o app) e quem já tem tarefas.
export function adminDayRows({ items = [], employees = [], shiftsToday = [] }) {
  const byEmp = new Map();
  const ensure = (id) => { if (!byEmp.has(id)) byEmp.set(id, { employeeId: id, items: [], scheduled: false }); return byEmp.get(id); };
  for (const s of shiftsToday) if (s.status !== "cancelled") ensure(s.uid).scheduled = true;
  for (const it of items) if (it.type !== "continuous") ensure(it.employeeId).items.push(it);
  const names = new Map(employees.map((e) => [e.id, e.fullName || e.name || "Colaborador"]));
  return [...byEmp.values()].map((r) => {
    const p = progressOf(r.items);
    const state = !r.items.length ? "not_started" : p.pending === 0 ? "complete" : "pending";
    return { ...r, name: names.get(r.employeeId) || "Colaborador", progress: p, state, awaiting: p.awaiting,
      pendingTitles: r.items.filter((i) => i.status === "pending").map((i) => i.title) };
  }).sort((a, b) => ({ pending: 0, not_started: 1, complete: 2 }[a.state] - { pending: 0, not_started: 1, complete: 2 }[b.state]) || a.name.localeCompare(b.name, "pt-BR"));
}

// Histórico agrupado por dia (por colaborador) ou por função (pelas funções gravadas na tarefa).
export function historyByDay(items = []) {
  const days = new Map();
  for (const it of items) {
    if (it.type === "continuous") continue;
    if (!days.has(it.workDay)) days.set(it.workDay, []);
    days.get(it.workDay).push(it);
  }
  return [...days.entries()].sort((a, b) => b[0].localeCompare(a[0]))
    .map(([day, list]) => ({ day, progress: progressOf(list), pending: list.filter((i) => i.status === "pending"), items: list }));
}
export function historyByRole(items = []) {
  const roles = [...GAMIFICATION_ROLES.map((r) => r.id), ALL_ROLES];
  return roles.map((role) => {
    const list = items.filter((it) => it.type !== "continuous" && Array.isArray(it.roles) && it.roles.includes(role));
    return { role, progress: progressOf(list), count: list.length };
  }).filter((r) => r.count > 0);
}

// Histórico: o modo "Por função" mostra o resumo de todas as funções; o modo "Por pessoa"
// tem seu próprio seletor só com pessoas (antes, nomes apareciam no seletor de função).
export const HISTORY_MODES = [{ value: "role", label: "Por função" }, { value: "person", label: "Por pessoa" }];
export function historyPeopleOptions(people = []) {
  return people.filter((p) => p && p.id)
    .map((p) => ({ value: String(p.id), label: String(p.fullName || "").trim() || "Sem nome" }))
    .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
}

export function lastDays(today, n) {
  const out = [];
  const base = Date.parse(today + "T12:00:00Z");
  for (let i = 0; i < n; i++) out.push(new Date(base - i * 86400000).toISOString().slice(0, 10));
  return out;
}

// Modelos iniciais (o RH cria com um toque e depois edita, reordena, desativa ou arquiva).
export const STARTER_TEMPLATES = [
  { title: "Repor papel e sachês nas papeleiras", type: "shift", moment: "inicio", roles: ["garcom"], order: 10 },
  { title: "Varrer e organizar o salão", type: "shift", moment: "inicio", roles: ["garcom"], order: 20 },
  { title: "Conferir a apresentação das mesas e do salão", type: "shift", moment: "inicio", roles: ["garcom"], order: 30 },
  { title: "Conferir estoque de ingredientes e insumos", type: "shift", moment: "inicio", roles: ["cozinha"], order: 10 },
  { title: "Registrar itens faltantes para a lista de compras", description: "Anote aqui o que está faltando. O RH vê na hora.", type: "shift", moment: "inicio", roles: ["cozinha"], order: 20, collectsMissing: true },
  { title: "Organizar e conferir a praça de trabalho", type: "shift", moment: "inicio", roles: ["cozinha"], order: 30 },
  { title: "Conferir todos os itens necessários antes de iniciar o turno", type: "shift", moment: "inicio", roles: ["fritadeira"], order: 10 },
  { title: "Verificar óleo, equipamentos e utensílios", type: "shift", moment: "inicio", roles: ["fritadeira"], order: 20 },
  { title: "Conferir estoque e reposição dos produtos para fritura", type: "shift", moment: "inicio", roles: ["fritadeira"], order: 30 },
  { title: "Repor cervejas nas geladeiras", type: "shift", moment: "inicio", roles: ["bar"], order: 10 },
  { title: "Repor vinhos nas geladeiras", type: "shift", moment: "inicio", roles: ["bar"], order: 20 },
  { title: "Repor demais bebidas nas geladeiras", type: "shift", moment: "inicio", roles: ["bar"], order: 30 },
];

// Itens faltantes da cozinha (só um registro do que falta; não é controle de estoque).
export const MISSING_STATUS = { open: "Novo", aware: "Ciente", provided: "Comprado", cancelled: "Removido" };
export function cleanMissingName(value) {
  return String(value || "").trim().replace(/\s+/g, " ").slice(0, 80);
}
