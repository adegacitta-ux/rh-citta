// XP e níveis da capivara — funções puras (testadas em xp.test.mjs).
// XP é só reconhecimento: não entra em diária, pagamento, taxa de serviço, bônus, ponto,
// presença ou elegibilidade. As garantias (uma vez por tarefa, sem editar saldo) ficam nas
// regras do Firestore; aqui ficam os cálculos e os documentos que o app grava.

// Pontos por tarefa (configurável no modelo), com limite para evitar abuso.
export const XP_TASK_MAX = 50;
export const XP_ADJUST_MAX = 500;
export const XP_DEFAULT_TASK = 10;

export const XP_EVENT_TYPES = ["task_completed", "task_adjustment"];
// Fontes futuras já previstas (só "checklist" e "admin" existem hoje).
export const XP_SOURCE_TYPES = ["checklist", "admin", "attendance", "punctuality", "training", "quality", "individual_goal", "team_goal"];

export const LEVELS = [
  { level: 1, name: "Filhote", min: 0 },
  { level: 2, name: "Aprendiz", min: 100 },
  { level: 3, name: "Parceiro", min: 250 },
  { level: 4, name: "Lenda do Boteco", min: 500 },
];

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
