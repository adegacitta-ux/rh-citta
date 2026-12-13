// Texto do aviso de XP no celular (puro, testado em xp-aviso.test.mjs).
// Correções do RH (task_adjustment) e eventos sem pontos não viram aviso.
const fmt = (n) => Number(n || 0).toLocaleString("pt-BR");
const cut = (s, n) => { const t = String(s || "").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };

export function xpNotice(event, totalXp) {
  if (!event || event.status !== "active") return null;
  const pts = Number(event.points);
  if (!Number.isFinite(pts) || pts <= 0 || !event.employeeId) return null;
  let title;
  switch (event.eventType) {
    case "task_completed": title = "✅ +" + pts + " XP: tarefa aprovada"; break;
    case "recognition": title = "🎁 +" + pts + " XP de reconhecimento"; break;
    case "worked_hours": title = "⏱️ +" + pts + " XP pelas horas trabalhadas"; break;
    case "punctuality": title = "⏰ +" + pts + " XP de pontualidade"; break;
    default: return null;
  }
  const detail = event.eventType === "task_completed" || event.eventType === "recognition" ? cut(event.reason, 80) : "";
  const total = totalXp != null && Number.isFinite(Number(totalXp)) ? "Seu total: " + fmt(totalXp) + " XP." : "";
  return {
    title,
    body: [detail, total].filter(Boolean).join(" · ") || "Continue assim!",
    // Mesma "etiqueta": vários XP seguidos (ex.: "Aprovar todas") viram um aviso só no celular.
    tag: "rh-citta-xp",
    url: "./",
  };
}

// Erros do envio que significam "esse aparelho não recebe mais": o token sai da lista.
export const DEAD_TOKEN_CODES = ["messaging/registration-token-not-registered", "messaging/invalid-registration-token", "messaging/invalid-argument"];
