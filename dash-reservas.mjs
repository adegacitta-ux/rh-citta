// Aviso "Nova reserva" na rotina do dia (Gestão › Hoje): pedidos do site ainda a confirmar.
// Puro (sem Firebase) para testar com `node --test`.
const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function shortDate(date) {
  const [y, m, d] = String(date || "").split("-").map(Number);
  if (!y || !m || !d) return "";
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return WEEKDAYS[w] + ", " + String(d).padStart(2, "0") + "/" + String(m).padStart(2, "0");
}
function createdMillis(item) {
  const c = item && item.createdAt;
  if (!c) return 0;
  if (typeof c.toMillis === "function") return c.toMillis();
  if (typeof c.seconds === "number") return c.seconds * 1000;
  const n = Date.parse(c);
  return Number.isFinite(n) ? n : 0;
}

// items = reservas do site com status "pending". Só conta de hoje em diante; a mais nova primeiro.
export function pendingReservationsNotice(items, today) {
  const list = (items || [])
    .filter(item => item && item.source === "site" && item.status === "pending" && String(item.date || "") >= today)
    .sort((a, b) => createdMillis(b) - createdMillis(a));
  if (!list.length) return null;
  const latest = list[0];
  const people = Number(latest.people) || 0;
  const who = String(latest.name || "Cliente").trim().split(/\s+/).slice(0, 2).join(" ");
  const detail = who + " · " + shortDate(latest.date) + (people ? " · " + people + (people === 1 ? " pessoa" : " pessoas") : "");
  return {
    count: list.length,
    ids: list.map(item => item.id),
    title: list.length === 1 ? "Nova reserva para confirmar" : list.length + " reservas para confirmar",
    detail: (list.length > 1 ? "Mais recente: " : "") + detail + " · confirme pelo WhatsApp"
  };
}

// Ids que não estavam na leitura anterior (para tocar o som só quando chega pedido novo).
export function arrivedIds(previousIds, currentIds) {
  const before = new Set(previousIds || []);
  return (currentIds || []).filter(id => !before.has(id));
}

// Aviso de sugestões, reclamações e elogios NOVOS: abertos e ainda não vistos pelo RH
// (seenAt é gravado quando alguém do RH abre a tela Sugestões e reclamações).
export function feedbackNotice(items) {
  const open = (items || []).filter(item => item && item.status === "open" && !item.seenAt);
  if (!open.length) return null;
  const counts = { complaint: 0, suggestion: 0, praise: 0 };
  open.forEach(item => { counts[["complaint", "praise"].includes(item.type) ? item.type : "suggestion"]++; });
  const parts = [
    counts.complaint ? counts.complaint + (counts.complaint === 1 ? " reclamação" : " reclamações") : "",
    counts.suggestion ? counts.suggestion + (counts.suggestion === 1 ? " sugestão" : " sugestões") : "",
    counts.praise ? counts.praise + (counts.praise === 1 ? " elogio" : " elogios") : ""
  ].filter(Boolean);
  return {
    count: open.length,
    complaints: counts.complaint,
    title: open.length === 1 ? "1 mensagem nova da equipe" : open.length + " mensagens novas da equipe",
    detail: parts.join(" · ") + " · toque para ler"
  };
}
