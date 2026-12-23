// Calendário único da operação (visão mensal de Reservas, 20/12/2026).
// Junta, por dia, o que hoje fica em telas separadas: reservas (público previsto),
// equipe escalada (com a resposta Vou / Não posso) e indisponibilidades avisadas.
// Só leitura: não grava nada, não muda regras de reservas, escala ou agenda Google.
import { reservationUnits } from "./clientes.mjs?v=20261223-presencaagenda1";

// Mesmas referências de dimensionamento da visão diária (pessoas por profissional).
export const STAFF_ROLES = [
  { key: "waiters", label: "Garçons", short: "G", healthy: 20, match: /gar[çc]o[mn]|gar[çc]onete|sal[aã]o|atendimento/i },
  { key: "bar", label: "Bar", short: "B", healthy: 30, match: /\bbar|barman|bartender|drinks?/i },
  { key: "kitchen", label: "Cozinha", short: "C", healthy: 30, match: /cozinha|cozinheir/i },
  { key: "fryer", label: "Fritadeira", short: "F", healthy: 25, match: /fritadeira|fritura/i }
];

// Funções da ficha (employees.roles) → setor do dimensionamento.
const PROFILE_ROLE_KEYS = { garcom: "waiters", bar: "bar", cozinha: "kitchen", fritadeira: "fryer" };

export function profileRoleKeys(roles) {
  const list = Array.isArray(roles) ? roles : [];
  return Object.keys(PROFILE_ROLE_KEYS).filter(id => list.includes(id)).map(id => PROFILE_ROLE_KEYS[id]);
}

export function staffRoleKey(role) {
  const text = String(role || "");
  // Fritadeira antes de cozinha: "cozinha (fritadeira)" conta como fritadeira.
  for (const key of ["fryer", "kitchen", "bar", "waiters"]) {
    if (STAFF_ROLES.find(item => item.key === key).match.test(text)) return key;
  }
  return "other";
}

function positivePeople(value) {
  const people = Number(value);
  return Number.isFinite(people) && people > 0 ? people : 0;
}

// Mesmo critério da visão diária para quantas pessoas uma reserva conta.
export function reservationPeopleForDay(item) {
  if (!item || item.status === "released" || item.status === "cancelled") return 0;
  if (item.status === "arrived" && item.actualPeople != null && Number.isFinite(Number(item.actualPeople))) return Number(item.actualPeople);
  return positivePeople(item.people);
}

export function dayReservationSummary(reservations, settings) {
  const records = (reservations || []).filter(item => item.status !== "cancelled" && !item.onlyRhLines);
  let people = 0, missing = 0, pending = 0;
  records.forEach(item => {
    if (!positivePeople(item.people)) missing++;
    else people += reservationPeopleForDay(item);
    if (item.source === "site" && item.status === "pending") pending++;
  });
  const walkIns = Math.max(0, Number(settings && settings.walkIns) || 0);
  return { reservations: records.reduce((sum, item) => sum + reservationUnits(item), 0), booked: people, walkIns, people: people + walkIns, missing, pending };
}

export function staffNeeded(people) {
  const total = Math.max(0, Number(people) || 0);
  const byRole = STAFF_ROLES.map(role => ({ key: role.key, label: role.label, short: role.short, needed: total > 0 ? Math.ceil(total / role.healthy) : 0 }));
  return { byRole, total: byRole.reduce((sum, role) => sum + role.needed, 0) };
}

// Escala do dia: quem vai (confirmado ou aguardando) e quem respondeu Não posso.
// O setor vem da função escrita na escala; se ela estiver vazia, vem das Funções marcadas na ficha
// (roles: { uid: ["garcom", ...] }). Quem tem várias funções na ficha conta uma vez só, no setor
// dela em que mais falta gente no dia (need: resultado de staffNeeded).
export function dayTeamSummary(shifts, names, roles, need) {
  const list = (shifts || []).filter(item => item.status !== "cancelled");
  const label = uid => (names && names[uid]) || "Freelancer";
  const people = list.map(item => ({
    uid: item.uid,
    name: label(item.uid),
    role: item.role || "",
    roleKey: staffRoleKey(item.role),
    fromProfile: false,
    profileKeys: String(item.role || "").trim() ? [] : profileRoleKeys(roles && roles[item.uid]),
    response: item.responseStatus === "confirmed" || item.responseStatus === "declined" ? item.responseStatus : "pending"
  })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const active = people.filter(item => item.response !== "declined");
  const missingIn = key => {
    const target = need ? need.byRole.find(role => role.key === key).needed : 0;
    return target - active.filter(item => item.roleKey === key).length;
  };
  // Primeiro quem só tem uma função; quem tem várias cobre o que sobrar.
  people.filter(item => item.profileKeys.length).sort((a, b) => a.profileKeys.length - b.profileKeys.length).forEach(item => {
    item.roleKey = item.profileKeys.reduce((best, key) => missingIn(key) > missingIn(best) ? key : best);
    item.role = STAFF_ROLES.find(role => role.key === item.roleKey).label;
    item.fromProfile = true;
  });
  people.forEach(item => { delete item.profileKeys; });
  const byRole = STAFF_ROLES.map(role => ({ key: role.key, label: role.label, short: role.short, count: active.filter(item => item.roleKey === role.key).length }));
  return {
    people,
    scheduled: active.length,
    confirmed: active.filter(item => item.response === "confirmed").length,
    pending: active.filter(item => item.response === "pending").length,
    declined: people.length - active.length,
    others: active.filter(item => item.roleKey === "other").length,
    byRole
  };
}

function isClosed(closedDates, date) {
  return Object.prototype.hasOwnProperty.call(closedDates || {}, date);
}

export function dayUnavailable(rows, names) {
  return (rows || []).filter(item => item.status !== "cancelled")
    .map(item => ({ uid: item.uid, name: (names && names[item.uid]) || "Freelancer", reason: item.reason || "" }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

// Situação da equipe no dia, para a cor do selo no calendário.
// closed: dia marcado como sem expediente; none: nada previsto; ok: escalados cobrem a necessidade; short: falta gente; extra: há escala sem público previsto.
export function teamStatus(needed, team, closed = false) {
  if (closed) return "closed";
  if (!needed && !team.scheduled) return "none";
  if (!needed) return "extra";
  return team.scheduled >= needed ? "ok" : "short";
}

// closedDates: { "AAAA-MM-DD": motivo }, dias marcados como sem expediente.
export function buildOperationDay({ date, reservations, settings, shifts, unavailable, names, roles, closedDates }) {
  const booking = dayReservationSummary((reservations || []).filter(item => item.date === date), settings);
  const need = staffNeeded(booking.people);
  const team = dayTeamSummary((shifts || []).filter(item => item.date === date), names, roles, need);
  const off = dayUnavailable((unavailable || []).filter(item => item.date === date), names);
  const closed = isClosed(closedDates, date);
  return { date, booking, need, team, off, closed, status: teamStatus(need.total, team, closed) };
}

// fromDate (opcional, AAAA-MM-DD): os alertas do resumo (equipe abaixo do previsto, sem resposta)
// só contam deste dia em diante, porque dia que já passou não tem mais o que fazer.
export function buildOperationMonth({ month, reservations, settings, shifts, unavailable, names, roles, closedDates, fromDate = "" }) {
  const [year, number] = String(month).split("-").map(Number);
  const total = new Date(Date.UTC(year, number, 0)).getUTCDate();
  const days = [];
  for (let day = 1; day <= total; day++) {
    const date = month + "-" + String(day).padStart(2, "0");
    const daySettings = (settings || []).find(item => item.date === date) || {};
    days.push(buildOperationDay({ date, reservations, settings: daySettings, shifts, unavailable, names, roles, closedDates }));
  }
  return {
    days,
    offset: (new Date(Date.UTC(year, number - 1, 1)).getUTCDay() + 6) % 7,
    totals: {
      reservations: days.reduce((sum, day) => sum + day.booking.reservations, 0),
      people: days.reduce((sum, day) => sum + day.booking.people, 0),
      missing: days.reduce((sum, day) => sum + day.booking.missing, 0),
      shortDays: days.filter(day => day.date >= fromDate && day.status === "short").length,
      pendingResponses: days.filter(day => day.date >= fromDate).reduce((sum, day) => sum + day.team.pending, 0)
    }
  };
}

// Visão diária: lista do quadro "Escolher para <setor>", já com quem está na escala do dia.
// Quem está na escala fica travado (escalar de novo é recusado pela tela Escala); quem avisou que
// não pode continua disponível para escolha, com aviso. team: dayTeamSummary; off: dayUnavailable.
export function staffingPickerRows({ employees, team, off, roleKey }) {
  const scheduled = new Map(((team && team.people) || []).map(item => [item.uid, item]));
  const unavailable = new Set((off || []).map(item => item.uid));
  const names = new Map((employees || []).filter(item => item.status === "active").map(item => [item.id, item.fullName || item.email || "Freelancer"]));
  // Escalado que depois ficou inativo na ficha também aparece, para a lista bater com o total do cartão.
  scheduled.forEach(item => { if (!names.has(item.uid)) names.set(item.uid, item.name); });
  return [...names].map(([uid, name]) => {
    const shift = scheduled.get(uid);
    const inSector = Boolean(shift) && shift.roleKey === roleKey;
    const sector = shift && !inSector ? (STAFF_ROLES.find(role => role.key === shift.roleKey) || {}).label || shift.role || "sem função" : "";
    return {
      uid, name, inSector, sector,
      scheduled: Boolean(shift),
      response: shift ? shift.response : "",
      checked: inSector && shift.response !== "declined",
      unavailable: !shift && unavailable.has(uid)
    };
  }).sort((a, b) => Number(b.inSector) - Number(a.inSector) || a.name.localeCompare(b.name, "pt-BR"));
}

// Resumo curto que a Escala mostra ao vir de Reservas: quanto a noite pede e quanto já tem.
export function scaleNeedNote(need, scheduled) {
  const total = Math.max(0, Number(need?.total) || 0);
  if (!total) return "";
  const parts = (need.byRole || []).filter(role => role.needed > 0).map(role => role.label.toLowerCase() + " " + role.needed);
  const have = Number.isFinite(scheduled) ? Math.max(0, scheduled) : null;
  let text = "A noite pede " + total + (total === 1 ? " pessoa" : " pessoas") + (parts.length ? " (" + parts.join(", ") + ")" : "") + ".";
  if (have !== null) text += have >= total ? " Já tem " + have + " na escala: completa." : " Já tem " + have + " na escala, faltam " + (total - have) + ".";
  return text;
}

// Aviso em Hoje: dias que ficaram sem equipe porque quem estava na escala respondeu que não vai.
// Só entram dias em que o RH chegou a escalar alguém: dia sem nenhuma escala não gera aviso, porque o bar
// pode simplesmente não abrir. Com gente ainda na escala, só avisa se as reservas do dia pedirem mais.
// Cancelar na Escala o turno de quem recusou, ou marcar o dia como sem expediente, tira o dia do aviso.
export const TEAM_GAP_DAYS = 14;
const GAP_WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
export function teamGapDays({ shifts, reservations, settings, names, roles, closedDates, from, to }) {
  const dates = [...new Set((shifts || [])
    .filter(item => item.status !== "cancelled" && item.responseStatus === "declined" && item.date >= from && item.date <= to && !isClosed(closedDates, item.date))
    .map(item => item.date))].sort();
  return dates.map(date => {
    const day = buildOperationDay({
      date, reservations, settings: (settings || []).find(item => item.date === date) || {}, shifts, unavailable: [], names, roles
    });
    const have = day.team.scheduled, empty = have === 0;
    if (!empty && have >= day.need.total) return null;
    const who = [...new Set(day.team.people.filter(item => item.response === "declined").map(item => item.name.trim().split(/\s+/)[0]))];
    const [year, month, number] = date.split("-").map(Number);
    const booked = day.booking.booked;
    return {
      date, empty,
      title: GAP_WEEKDAYS[new Date(Date.UTC(year, month - 1, number)).getUTCDay()] + ", " + date.slice(8) + "/" + date.slice(5, 7) + ": " +
        (empty ? "ninguém na escala" : have + " de " + day.need.total + " na escala"),
      detail: (who.length > 1 ? who.slice(0, -1).join(", ") + " e " + who.at(-1) + " não vão" : who[0] + " não vai") +
        (booked ? " • " + booked + (booked === 1 ? " pessoa reservada" : " pessoas reservadas") : ""),
      note: scaleNeedNote(day.need, have)
    };
  }).filter(Boolean);
}
