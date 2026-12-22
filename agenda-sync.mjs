// Última sincronização das escalas com a agenda "RH Città — Freelancers" (tela Escala).
// Puro, para testar com `node --test`.
export const AGENDA_SYNC_DOC = "agenda_freelancers"; // app_settings/agenda_freelancers

export function syncMillis(value) {
  if (!value) return null;
  const ms = typeof value.toMillis === "function" ? value.toMillis() : new Date(value).getTime();
  return Number.isFinite(ms) ? ms : null;
}

// Antes do primeiro registro, usa o dia gravado mais recentemente (calendar_daily_events.updatedAt).
export function lastSyncMillis(record, dailyDocs = []) {
  const recorded = syncMillis(record?.lastSyncAt);
  if (recorded) return recorded;
  const saved = dailyDocs.map(item => syncMillis(item?.updatedAt)).filter(Boolean);
  return saved.length ? Math.max(...saved) : null;
}

export function lastSyncText(ms) {
  if (!ms) return "Nenhuma sincronização registrada ainda.";
  const zone = { timeZone: "America/Sao_Paulo" };
  const date = new Date(ms).toLocaleDateString("pt-BR", { ...zone, day: "2-digit", month: "2-digit", year: "numeric" });
  const time = new Date(ms).toLocaleTimeString("pt-BR", { ...zone, hour: "2-digit", minute: "2-digit" });
  return "Última sincronização: " + date + " às " + time;
}

// ---- Cópia automática (functions/escala-agenda.mjs) ----
export const AUTO_SYNC_TEXT = "Escalas, indisponibilidades e aniversários da equipe vão sozinhos para a agenda RH Città — Freelancers.";

export function syncProblemText(record) {
  if (!record?.lastError) return "";
  return record.lastError === "sem_acesso"
    ? "A agenda não foi atualizada: o RH está sem acesso à agenda RH Città — Freelancers. Confira o compartilhamento dela no Google."
    : "A última tentativa de atualizar a agenda falhou. O RH tenta de novo sozinho em até uma hora.";
}

// O servidor já respondeu ao pedido feito em `requested`?
export function syncAnswered(record, requested) {
  return Boolean(requested) && [record?.lastSyncAt, record?.lastErrorAt].some(value => (syncMillis(value) || 0) >= requested);
}
