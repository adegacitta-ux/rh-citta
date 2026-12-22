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
