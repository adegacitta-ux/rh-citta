// XP e níveis da capivara — funções puras (testadas em xp.test.mjs).
// XP é só reconhecimento: não entra em diária, pagamento, taxa de serviço, bônus, ponto,
// presença ou elegibilidade. As garantias (uma vez por tarefa, sem editar saldo) ficam nas
// regras do Firestore; aqui ficam os cálculos e os documentos que o app grava.

// Pontos por tarefa (configurável no modelo), com limite para evitar abuso.
export const XP_TASK_MAX = 50;
export const XP_ADJUST_MAX = 500;
export const XP_DEFAULT_TASK = 10;

export const XP_EVENT_TYPES = ["task_completed", "task_adjustment", "punctuality", "recognition", "worked_hours", "academy_lesson", "training_bonus"];
// Fontes futuras já previstas (só "checklist" e "admin" existem hoje).
export const XP_SOURCE_TYPES = ["checklist", "admin", "attendance", "punctuality", "training", "quality", "individual_goal", "team_goal"];

// Níveis da capivara. Mudou aqui? Mude também o mapa de mínimos em firestore.rules.
export const LEVELS = [
  { level: 1, name: "Filhote", min: 0 },
  { level: 2, name: "Aprendiz", min: 200 },
  { level: 3, name: "Parceiro", min: 750 },
  { level: 4, name: "Lenda do Boteco", min: 2500 },
  { level: 5, name: "Ícone do Città", min: 8000 },
];
// Ritmo (13/12/2026, revisto com 1 XP por hora): tarefas iniciais (~30 XP por noite aprovada)
// + 1 de pontualidade + ~7 XP de horas = ~38 XP por noite. Aprendiz sai em ~5 noites, Parceiro
// em ~1 mês para quem é fixo, Lenda em ~4 meses e o Ícone do Città em ~1 ano vindo 4 noites
// por semana. Os mínimos também estão nas regras
// (gamificationLevelUps) e precisam mudar juntos.

export function cleanTaskXp(value) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, XP_TASK_MAX);
}

export function levelFor(totalXp) {
  const xp = Math.max(0, Number(totalXp) || 0);
  let cur = LEVELS[0];
  for (const l of LEVELS) if (xp >= l.min) cur = l;
  return cur;
}

// Progresso até o próximo nível (0–100). No último nível fica em 100.
export function levelProgress(totalXp) {
  const xp = Math.max(0, Number(totalXp) || 0);
  const cur = levelFor(xp);
  const next = LEVELS.find((l) => l.level === cur.level + 1) || null;
  if (!next) return { ...cur, xp, next: null, percent: 100, toNext: 0 };
  const span = next.min - cur.min;
  return { ...cur, xp, next, percent: Math.floor(((xp - cur.min) / span) * 100), toNext: next.min - xp };
}

// Níveis alcançados que ainda não têm registro de evolução (para comemorar uma vez só).
export function levelsToRecord(totalXp, recordedLevels = []) {
  const done = new Set(recordedLevels.map(Number));
  const cur = levelFor(totalXp).level;
  return LEVELS.filter((l) => l.level >= 2 && l.level <= cur && !done.has(l.level)).map((l) => l.level);
}
export function levelUpId(employeeId, level) { return employeeId + "_" + level; }

// Chave de idempotência = id do documento do evento. A mesma tarefa sempre dá a mesma chave,
// e as regras só deixam criar (nunca reescrever), então o XP da tarefa entra uma vez só.
export function xpIdempotencyKey({ employeeId, eventType, sourceType, sourceId }) {
  return [employeeId, eventType, sourceType, sourceId].join("_");
}

// Evento de XP pela conclusão de uma tarefa do checklist (pontos = os gravados na tarefa).
// Desde 12/12 quem cria é o RH ao aprovar: createdBy = validatedBy = quem aprovou.
export function taskCompletedEvent(item, actorUid, { approvedBy = null } = {}) {
  const points = cleanTaskXp(item?.xpPoints);
  if (!item?.id || !item.employeeId || points <= 0) return null;
  const idempotencyKey = xpIdempotencyKey({ employeeId: item.employeeId, eventType: "task_completed", sourceType: "checklist", sourceId: item.id });
  return {
    id: idempotencyKey,
    data: { employeeId: item.employeeId, eventType: "task_completed", sourceType: "checklist", sourceId: item.id, points, reason: String(item.title || "Tarefa concluída").slice(0, 100), createdBy: actorUid, validatedBy: approvedBy, idempotencyKey, status: "active" },
  };
}

// Correção do RH: sempre com justificativa; vira um evento novo (o histórico nunca é editado).
export function adjustmentEvent({ employeeId, points, reason, actorUid, nonce }) {
  const p = Math.round(Number(points));
  const why = String(reason || "").trim();
  if (!employeeId || !Number.isFinite(p) || p === 0 || Math.abs(p) > XP_ADJUST_MAX || why.length < 5) return null;
  const sourceId = String(nonce || Date.now());
  const idempotencyKey = xpIdempotencyKey({ employeeId, eventType: "task_adjustment", sourceType: "admin", sourceId });
  return {
    id: idempotencyKey,
    data: { employeeId, eventType: "task_adjustment", sourceType: "admin", sourceId, points: p, reason: why.slice(0, 200), createdBy: actorUid, validatedBy: actorUid, idempotencyKey, status: "active" },
  };
}

// --- Marcou como feita e não fez ---
// Perde os pontos da tarefa (2ª vez em 30 dias: dobro; da 3ª em diante: triplo), além de devolver o
// que ela já tinha dado se foi aprovada. "Vez" = noite de trabalho: várias tarefas da mesma noite
// contam como uma vez só. Só contam as descontadas por esta regra (correção com `strike`).
export const STRIKE_WINDOW_DAYS = 30;
export const STRIKE_TALK = 3; // a partir desta vez a gestão recebe o alerta para conversar
const DAY_MS = 86400000;
const toMs = (v) => (v?.toMillis ? v.toMillis() : v instanceof Date ? v.getTime() : Number(v) || 0);
export function falseMarkEntry(item) {
  const list = Array.isArray(item?.corrections) ? item.corrections : [];
  const last = list[list.length - 1];
  return item?.status === "cancelled" && last?.action === "undone" && Number(last.strike) > 0 ? last : null;
}
export function strikeFor(item, items = []) {
  const day = Date.parse(item?.workDay);
  const nights = new Set(items
    .filter((i) => i && i.employeeId === item?.employeeId && i.workDay !== item.workDay && falseMarkEntry(i) && Math.abs(Date.parse(i.workDay) - day) < STRIKE_WINDOW_DAYS * DAY_MS)
    .map((i) => i.workDay));
  return nights.size + 1;
}
export function strikeFactor(strike) { return Math.min(3, Math.max(1, Number(strike) || 1)); }
export function falseMarkLoss(item, strike = 1) {
  return cleanTaskXp(item?.xpPoints) * strikeFactor(strike) + Math.max(0, Number(item?.xpAwarded) || 0);
}
// Quem chegou à 3ª vez e a gestão ainda não marcou "Já conversei" (talked = { colaborador: ms }).
export function talkAlerts(items = [], talked = {}, nowMs = Date.now()) {
  const byEmp = new Map();
  for (const it of items) {
    const e = falseMarkEntry(it);
    if (!e || e.strike < STRIKE_TALK || toMs(e.at) <= Math.max(Number(talked?.[it.employeeId]) || 0, nowMs - STRIKE_WINDOW_DAYS * DAY_MS)) continue;
    byEmp.set(it.employeeId, Math.max(byEmp.get(it.employeeId) || 0, e.strike));
  }
  return [...byEmp].map(([employeeId, strike]) => ({ employeeId, strike }));
}
// Explicação para o colaborador, a partir dos dados gravados no evento (`detail`).
export function penaltyExplanation(event, dayText = (d) => d) {
  const d = event?.detail;
  if (!d) return [String(event?.reason || "Correção do RH")];
  const base = Number(d.points) || 0, factor = strikeFactor(d.strike), refunded = Number(d.refunded) || 0;
  const lines = [
    `Você marcou “${d.title}” como feita em ${dayText(d.workDay)}, mas o RH conferiu e ela não foi feita.`,
    `Motivo do RH: ${d.reason}`,
    factor > 1 ? `Desconto: ${base} XP × ${factor} = ${base * factor} XP, porque foi a ${d.strike}ª vez em ${STRIKE_WINDOW_DAYS} dias.` : `Desconto: ${base} XP, os pontos da tarefa.`,
  ];
  if (refunded) lines.push(`Também saíram os ${refunded} XP que ela deu quando foi aprovada.`);
  if (Math.abs(Number(event.points) || 0) < base * factor + refunded) lines.push("Você tinha menos XP que o desconto, então seu saldo ficou em zero.");
  return lines;
}
export function penaltyNextStep(strike) {
  if (!strike) return "Se achar que foi engano, fale com o RH.";
  const next = strike >= STRIKE_TALK ? "A gestão vai conversar com você. Enquanto se repetir em 30 dias, o desconto é o triplo."
    : strike === 2 ? "Se acontecer de novo em 30 dias, o desconto é o triplo e a gestão vai conversar com você."
    : "Se acontecer de novo em 30 dias, o desconto é o dobro.";
  return next + " Marque só o que você fez. Se achar que foi engano, fale com o RH.";
}
// A capivara fica triste por 24 horas depois de um desconto.
export function sadUntil(events = []) {
  return Math.max(0, ...events.filter((e) => e?.eventType === "task_adjustment" && e.status === "active" && Number(e.points) < 0 && toMs(e.createdAt) >= PENALTY_NOTICE_SINCE).map((e) => toMs(e.createdAt) + DAY_MS));
}
// O saldo nunca fica negativo (as regras também não deixam): tira só até zerar.
export function lossWithinBalance(loss, totalXp) {
  return Math.min(Math.max(0, Number(loss) || 0), Math.max(0, Number(totalXp) || 0));
}
// XP que a última correção do RH tirou desta tarefa (0 se não tirou).
export function xpRemovedFrom(item) {
  const list = Array.isArray(item?.corrections) ? item.corrections : [];
  return Math.max(0, Number(list[list.length - 1]?.xpRemoved) || 0);
}

// Saldo calculado só pelo histórico (eventos repetidos com a mesma chave contam uma vez).
export function xpBalance(events = []) {
  const seen = new Set();
  let total = 0;
  for (const e of events) {
    if (!e || seen.has(e.idempotencyKey)) continue;
    seen.add(e.idempotencyKey);
    if (e.status !== "active") continue;
    total += Number(e.points) || 0;
  }
  return total;
}

// --- Pontualidade: +1 XP automático ao bater a entrada no horário ---
// Turno de terça a sábado às 19h, horário de Brasília (UTC-3, sem horário de verão desde 2019).
// Conta como pontual quem bate a entrada entre 12h e 19h10 (10 min de tolerância, igual ao selo
// "Pontualidade" da Meta). Um evento por noite (id fixo pela data), conferido nas regras do Firestore
// com o horário do SERVIDOR gravado na entrada — por isso não precisa de aprovação do RH.
export const PUNCTUALITY = {
  points: 1,
  weekdays: [2, 3, 4, 5, 6], // 1 = segunda … 7 = domingo (igual a timestamp.dayOfWeek() das regras)
  startMinutes: 19 * 60,
  toleranceMinutes: 10,
  earliestMinutes: 12 * 60,
  utcOffsetMinutes: -180,
};
const pad2 = (n) => String(n).padStart(2, "0");
// Hora local de Brasília de um instante (Date, Timestamp do Firestore ou ms).
export function brasiliaParts(when) {
  const ms = when?.toMillis ? when.toMillis() : when instanceof Date ? when.getTime() : Number(when);
  if (!Number.isFinite(ms)) return null;
  const d = new Date(ms + PUNCTUALITY.utcOffsetMinutes * 60000);
  const dow = d.getUTCDay() === 0 ? 7 : d.getUTCDay();
  return { date: d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate()), weekday: dow, minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
}
// A entrada vale XP de pontualidade? Devolve a noite (AAAA-MM-DD) ou null.
export function punctualityDay(entryAt) {
  const p = brasiliaParts(entryAt);
  if (!p || !PUNCTUALITY.weekdays.includes(p.weekday)) return null;
  if (p.minutes < PUNCTUALITY.earliestMinutes || p.minutes > PUNCTUALITY.startMinutes + PUNCTUALITY.toleranceMinutes) return null;
  return p.date;
}
export function punctualityEvent({ employeeId, entryId, entryAt, actorUid }) {
  const day = punctualityDay(entryAt);
  if (!employeeId || !entryId || !day) return null;
  const idempotencyKey = xpIdempotencyKey({ employeeId, eventType: "punctuality", sourceType: "punctuality", sourceId: day });
  return {
    id: idempotencyKey,
    data: { employeeId, eventType: "punctuality", sourceType: "punctuality", sourceId: day, timeEntryId: entryId, points: PUNCTUALITY.points, reason: "Pontualidade", createdBy: actorUid, validatedBy: null, idempotencyKey, status: "active" },
  };
}

// --- Reconhecimento: o RH envia XP quando a pessoa ajuda além do combinado ---
// Sempre positivo, com motivo, até XP_RECOGNITION_MAX por envio. A pessoa vê um aviso de parabéns
// ao abrir o app (uma vez por envio, guardado no aparelho). Não vale dinheiro (igual a todo XP).
export const XP_RECOGNITION_MAX = 50;
export const RECOGNITION_POINTS = [5, 10, 20];
export const RECOGNITION_REASONS = [
  "Ajudou além do combinado",
  "Cobriu um colega",
  "Ficou até o fim para ajudar",
  "Cliente elogiou o atendimento",
  "Iniciativa e capricho",
];
export function recognitionEvent({ employeeId, points, reason, actorUid, nonce }) {
  const p = Math.round(Number(points));
  const why = String(reason || "").trim().replace(/\s+/g, " ");
  if (!employeeId || !actorUid || !Number.isFinite(p) || p < 1 || p > XP_RECOGNITION_MAX || why.length < 5 || why.length > 120) return null;
  const sourceId = String(nonce || Date.now().toString(36));
  const idempotencyKey = xpIdempotencyKey({ employeeId, eventType: "recognition", sourceType: "admin", sourceId });
  return {
    id: idempotencyKey,
    data: { employeeId, eventType: "recognition", sourceType: "admin", sourceId, points: p, reason: why, createdBy: actorUid, validatedBy: actorUid, idempotencyKey, status: "active" },
  };
}
// Reconhecimentos ainda não mostrados neste aparelho (só os dos últimos `days` dias), mais antigo primeiro.
export function unseenRecognitions(events = [], seenIds = [], nowMs = Date.now(), days = 14) {
  return unseenEvents(events, seenIds, nowMs - days * 86400000, (e) => e.eventType === "recognition");
}
// Descontos de XP ainda não avisados neste aparelho (mesmos 14 dias). Os de antes do aviso existir ficam de fora.
export const PENALTY_NOTICE_SINCE = Date.parse("2026-12-22T16:30:00-03:00");
export function unseenPenalties(events = [], seenIds = [], nowMs = Date.now(), days = 14) {
  return unseenEvents(events, seenIds, Math.max(PENALTY_NOTICE_SINCE, nowMs - days * 86400000), (e) => e.eventType === "task_adjustment" && Number(e.points) < 0);
}
function unseenEvents(events, seenIds, since, match) {
  const seen = new Set(seenIds);
  const ms = (e) => (e?.createdAt?.toMillis ? e.createdAt.toMillis() : e?.createdAt instanceof Date ? e.createdAt.getTime() : Number(e?.createdAt) || 0);
  return events
    .filter((e) => e && match(e) && e.status === "active" && !seen.has(e.idempotencyKey) && ms(e) >= since)
    .sort((a, b) => ms(a) - ms(b));
}

// --- Horas trabalhadas: +1 XP por hora completa de ponto fechado ---
// Automático (sem aprovação): as regras recalculam as horas com os horários do SERVIDOR gravados
// no ponto (entrada e saída). Um evento por registro de ponto (id fixo), no máximo 12 XP, e só
// para entradas a partir de 13/12/2026 (não dá XP retroativo).
export const WORKED_HOURS = {
  maxPoints: 12,
  sinceMs: Date.UTC(2026, 11, 13), // 13/12/2026 00:00 UTC (igual a timestamp.date(2026, 12, 13) nas regras)
  lookbackDays: 30,
};
const msOf = (t) => (t?.toMillis ? t.toMillis() : t instanceof Date ? t.getTime() : Number(t));
export function workedHoursPoints(entryAt, exitAt) {
  const a = msOf(entryAt), b = msOf(exitAt);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) return 0;
  return Math.min(WORKED_HOURS.maxPoints, Math.floor((b - a) / 3600000));
}
export function workedHoursEvent({ employeeId, entry, actorUid }) {
  if (!employeeId || !entry?.id || entry.employeeId !== employeeId || !entry.exitAt) return null;
  if (!(msOf(entry.entryAt) >= WORKED_HOURS.sinceMs)) return null;
  const points = workedHoursPoints(entry.entryAt, entry.exitAt);
  if (points < 1) return null;
  const idempotencyKey = xpIdempotencyKey({ employeeId, eventType: "worked_hours", sourceType: "attendance", sourceId: entry.id });
  return {
    id: idempotencyKey,
    data: { employeeId, eventType: "worked_hours", sourceType: "attendance", sourceId: entry.id, points, reason: "Horas trabalhadas", createdBy: actorUid, validatedBy: null, idempotencyKey, status: "active" },
  };
}
// Pontos fechados que ainda podem render XP de horas (dos últimos `lookbackDays` dias).
export function hoursToClaim(entries = [], employeeId, nowMs = Date.now()) {
  const since = Math.max(WORKED_HOURS.sinceMs, nowMs - WORKED_HOURS.lookbackDays * 86400000);
  return entries.filter((e) => e && e.exitAt && e.employeeId === employeeId && msOf(e.entryAt) >= since && workedHoursPoints(e.entryAt, e.exitAt) >= 1);
}
