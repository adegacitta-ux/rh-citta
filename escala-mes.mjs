// Freelancer fixo: escolher vários dias de um mês (ex.: todas as quintas de dezembro)
// e criar uma escala para cada dia de uma vez. Funções puras, testadas em escala-mes.test.mjs.

const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
export const WEEKDAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function pad(n) { return String(n).padStart(2, "0"); }

export function weekdayOf(dateKey) {
  const [y, m, d] = String(dateKey).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay();
}

// Mês atual e os próximos: [{key:"2026-12", label:"Dezembro"}, {key:"2027-01", label:"Janeiro 2027"}, ...]
export function monthOptions(todayKey, count = 3) {
  const [y, m] = String(todayKey).split("-").map(Number);
  const out = [];
  for (let i = 0; i < count; i++) {
    const year = y + Math.floor((m - 1 + i) / 12), month = ((m - 1 + i) % 12) + 1;
    out.push({ key: year + "-" + pad(month), label: MONTHS[month - 1] + (year !== y ? " " + year : "") });
  }
  return out;
}

export function monthDays(monthKey) {
  const [y, m] = String(monthKey).split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: last }, (_, i) => y + "-" + pad(m) + "-" + pad(i + 1));
}

// Dias do mês que caem nos dias da semana escolhidos, a partir de hoje (dias passados ficam de fora).
export function datesForWeekdays(monthKey, weekdays, fromKey = "") {
  const set = new Set(weekdays);
  return monthDays(monthKey).filter(d => d >= fromKey && set.has(weekdayOf(d)));
}

// O atalho do dia da semana aparece marcado quando todos os dias futuros daquele dia estão escolhidos.
export function fullWeekdays(monthKey, dates, fromKey = "") {
  const chosen = new Set(dates);
  const out = [];
  for (let w = 0; w < 7; w++) {
    const all = datesForWeekdays(monthKey, [w], fromKey);
    if (all.length && all.every(d => chosen.has(d))) out.push(w);
  }
  return out;
}

// Monta o que será criado. busy/off: (date) => Set de ids já escalados / que avisaram que não podem.
// closed: (date) => true quando o dia foi marcado como sem expediente.
export function planMonthShifts({ employeeIds = [], dates = [], busy = () => new Set(), off = () => new Set(), closed = () => false } = {}) {
  const create = [], skipped = [];
  const sorted = [...new Set(dates)].sort();
  for (const uid of employeeIds) {
    for (const date of sorted) {
      if (closed(date)) skipped.push({ uid, date, reason: "sem expediente" });
      else if (off(date).has(uid)) skipped.push({ uid, date, reason: "não pode" });
      else if (busy(date).has(uid)) skipped.push({ uid, date, reason: "já escalado" });
      else create.push({ uid, date });
    }
  }
  return { create, skipped };
}

export function shortDate(dateKey) {
  const [, m, d] = String(dateKey).split("-");
  return d + "/" + m;
}

// Separa escalas em "de hoje em diante" e "dias anteriores" (nada é apagado, só escondido na tela).
// today = noite de trabalho atual (antes das 06h ainda conta a noite anterior). Sem data fica em upcoming.
export function splitShiftsByDay(shifts = [], today) {
  const upcoming = [], past = [];
  for (const s of shifts) ((s.date || "") && s.date < today ? past : upcoming).push(s);
  return { upcoming, past };
}

// Resumo do dia recolhido na lista de escalas: "3 confirmados • 1 pendente • 1 cancelada".
export function shiftDaySummary(shifts = []) {
  const n = { confirmed: 0, pending: 0, declined: 0, cancelled: 0 };
  for (const s of shifts) n[s.status === "cancelled" ? "cancelled" : s.responseStatus in n ? s.responseStatus : "pending"]++;
  const labels = { confirmed: ["confirmado", "confirmados"], pending: ["pendente", "pendentes"], declined: ["recusado", "recusados"], cancelled: ["cancelada", "canceladas"] };
  return Object.keys(n).filter(k => n[k]).map(k => n[k] + " " + labels[k][n[k] === 1 ? 0 : 1]).join(" • ");
}

// Aviso mensal no WhatsApp: agrupa por pessoa as escalas do mês (de hoje em diante),
// sem canceladas nem recusadas. signature muda quando a escala da pessoa muda,
// para o botão voltar a "Avisar" depois de uma edição ou de um dia novo.
function activeUpcoming(shifts, today) {
  return shifts.filter(s => s && s.uid && s.date && s.date >= today && s.status !== "cancelled" && (s.responseStatus || "pending") !== "declined");
}

export function noticeMonths(shifts = [], today) {
  return [...new Set(activeUpcoming(shifts, today).map(s => s.date.slice(0, 7)))].sort();
}

export function monthNoticePeople(shifts = [], monthKey, today) {
  const byUid = new Map();
  for (const s of activeUpcoming(shifts, today)) {
    if (s.date.slice(0, 7) !== monthKey) continue;
    if (!byUid.has(s.uid)) byUid.set(s.uid, []);
    byUid.get(s.uid).push(s);
  }
  return [...byUid.entries()].map(([uid, list]) => {
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date) || String(a.start || "").localeCompare(String(b.start || "")));
    const signature = sorted.map(s => [s.id, s.date, s.start || "", s.end || "", s.role || ""].join("|")).join(";");
    return { uid, shifts: sorted, signature };
  });
}

// Agenda do colaborador: depois de responder, mostra só o status e esconde
// a troca de resposta em "Mudar resposta" (um botão, a resposta oposta).
export function shiftResponseView(responseStatus, autoConfirmed = false){
  const response=responseStatus==="confirmed"||responseStatus==="declined"?responseStatus:"pending";
  // Escala fixa (já nasce confirmada): a pessoa só mexe se não puder vir.
  if(response==="confirmed"&&autoConfirmed)return {response,answered:true,fixed:true,label:"Escala fixa • confirmada",cls:"is-confirmed",changeLabel:"Não vou poder ir",actions:[{response:"declined",label:"Confirmar que não vou",primary:false}]};
  if(response==="confirmed")return {response,answered:true,label:"Presença confirmada",cls:"is-confirmed",changeLabel:"Mudar resposta",actions:[{response:"declined",label:"Não vou mais",primary:false}]};
  if(response==="declined")return {response,answered:true,label:"Não poderá comparecer",cls:"is-declined",changeLabel:"Mudar resposta",actions:[{response:"confirmed",label:"Vou, sim",primary:true}]};
  return {response,answered:false,label:"Aguardando sua resposta",cls:"is-pending",actions:[{response:"confirmed",label:"Vou",primary:true},{response:"declined",label:"Não vou",primary:false}]};
}

// Calendário do mês na Agenda do colaborador. Uma célula por dia (null = espaço antes do dia 1).
// status do dia: pending > confirmed > declined; dia passado com escala (não recusada) = "past".
const RESPONSE_PRIORITY = { pending: 3, confirmed: 2, declined: 1 };
export function addMonths(monthKey, delta) {
  const [y, m] = String(monthKey).split("-").map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return Math.floor(idx / 12) + "-" + pad((idx % 12) + 1);
}
export function monthLabel(monthKey) {
  const [y, m] = String(monthKey).split("-").map(Number);
  return MONTHS[m - 1] + " " + y;
}
export function buildShiftCalendar(shifts = [], monthKey, today) {
  const byDate = new Map();
  for (const s of shifts) {
    if (!s || s.status === "cancelled" || !String(s.date || "").startsWith(monthKey)) continue;
    const r = s.responseStatus === "confirmed" || s.responseStatus === "declined" ? s.responseStatus : "pending";
    const prev = byDate.get(s.date);
    if (!prev || RESPONSE_PRIORITY[r] > RESPONSE_PRIORITY[prev]) byDate.set(s.date, r);
  }
  const days = monthDays(monthKey);
  const cells = Array(weekdayOf(days[0])).fill(null);
  for (const date of days) {
    const isPast = date < today;
    let status = byDate.get(date) || "";
    if (status && isPast) status = status === "declined" ? "" : "past";
    cells.push({ date, day: Number(date.slice(8)), status, isToday: date === today, isPast });
  }
  while (cells.length % 7) cells.push(null);
  const count = [...byDate.entries()].filter(([d, r]) => d >= today && r !== "declined").length;
  return { monthKey, label: monthLabel(monthKey), cells, count };
}

// Escalas ainda sem resposta (de hoje em diante), para o botão "Vou em todos" (14/12/2026).
// Cada dia vira "Qua 16/12". Canceladas e já respondidas ficam de fora.
// closed: (date) => true quando o dia foi marcado como sem expediente (não cobra resposta).
export function pendingShiftPrompt(shifts = [], today = "", closed = () => false) {
  const pending = shifts
    .filter(s => s && s.id && s.status !== "cancelled" && String(s.date || "") >= today && !closed(s.date)
      && (!s.responseStatus || s.responseStatus === "pending"))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  return {
    count: pending.length,
    ids: pending.map(s => s.id),
    days: pending.map(s => WEEKDAY_SHORT[weekdayOf(s.date)] + " " + shortDate(s.date)),
  };
}

// Avisos de indisponibilidade para a tela Hoje da gestão (14/12/2026, pedido do Ronan:
// "toda alteração de indisponibilidade deles"). Cada mudança do colaborador grava um aviso em
// absence_notices: declined (Não vou), undeclined (mudou para Vou), off_added (Não posso trabalhar),
// off_removed (Já posso trabalhar). O RH toca em Visto e o aviso sai da tela.
const WEEKDAY_LONG = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
export const ABSENCE_KINDS = ["declined", "undeclined", "off_added", "off_removed"];
export function absenceNoticeKind(previous, response) {
  if (response === "declined" && previous !== "declined") return "declined";
  if (response === "confirmed" && previous === "declined") return "undeclined";
  return null;
}
function millisOf(v) {
  if (!v) return 0;
  if (typeof v.toMillis === "function") return v.toMillis();
  if (typeof v.toDate === "function") return v.toDate().getTime();
  const n = new Date(v).getTime();
  return Number.isFinite(n) ? n : 0;
}
export function absenceNoticeView(notices = [], names = {}, today = "") {
  return notices
    .filter(n => n && !n.seen && ABSENCE_KINDS.includes(n.kind) && /^\d{4}-\d{2}-\d{2}$/.test(String(n.date || "")))
    .map(n => {
      const first = String(names[n.uid] || "Freelancer").trim().split(/\s+/)[0];
      // Frase direta, do jeito do Ronan: "João não pode vir quarta, 16/12".
      const day = WEEKDAY_LONG[weekdayOf(n.date)] + ", " + shortDate(n.date);
      const bad = n.kind === "declined" || n.kind === "off_added";
      const text = bad ? `${first} não pode vir ${day}` : `${first} agora pode vir ${day}`;
      const how = n.kind === "declined" ? "Marcou Não vou na escala" : n.kind === "undeclined" ? "Mudou a resposta para Vou"
        : n.kind === "off_added" ? "Marcou no app que não pode trabalhar" : "Tirou o aviso de folga";
      return { id: n.id, kind: n.kind, text, how, reason: String(n.reason || ""), date: n.date, past: !!today && n.date < today,
        bad, at: millisOf(n.createdAt) };
    })
    .sort((a, b) => b.at - a.at);
}

// Aviso antes de marcar "não posso" num dia em que a pessoa já está escalada (confirmada ou aguardando).
// Escala cancelada ou recusada ("Não vou") não conta. Devolve "" quando não há conflito.
export function unavailableConflictWarning(shifts = [], dateKey = "") {
  const shift = (shifts || []).find(s => s && s.date === dateKey && s.status !== "cancelled" && s.responseStatus !== "declined");
  if (!shift) return "";
  const when = WEEKDAY_SHORT[weekdayOf(dateKey)].toLowerCase() + ", " + shortDate(dateKey);
  return shift.responseStatus === "confirmed"
    ? "Atenção: você já confirmou a escala de " + when + ". Confira se o dia está certo. Ao avisar, sua escala desse dia muda para Não vou."
    : "Atenção: você está escalado(a) em " + when + ". Confira se o dia está certo. Ao avisar, sua escala desse dia muda para Não vou.";
}

// Regra do Ronan (20/12/2026): marcar "não posso" num dia em que a pessoa está escalada muda a escala
// desse dia para "Não vou" (recusa), para não ficar confirmada e indisponível ao mesmo tempo.
// Devolve as escalas que precisam virar "declined" (as mesmas que geram o aviso acima).
export function shiftsToDeclineOn(shifts = [], dateKey = "") {
  return (shifts || []).filter(s => s && s.id && s.date === dateKey && s.status !== "cancelled" && s.responseStatus !== "declined");
}

// Indisponibilidades na tela Escala do RH (20/12/2026, pedido do Ronan): agrupa por dia quem
// avisou que não pode vir, para aparecer junto da escala do dia e num quadro no topo.
// requests: docs de `availability` (uid, date, reason, status). names: {uid: nome}.
export function unavailableByDate(requests, names = {}) {
  const byDate = new Map();
  for (const u of requests || []) {
    if (!u || u.status === "cancelled" || typeof u.date !== "string" || !u.date) continue;
    const list = byDate.get(u.date) || [];
    list.push({ id: u.id, uid: u.uid, name: names[u.uid] || "Freelancer", reason: String(u.reason || "").trim() });
    byDate.set(u.date, list);
  }
  for (const list of byDate.values()) list.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return new Map([...byDate.entries()].sort((a, b) => a[0].localeCompare(b[0])));
}
