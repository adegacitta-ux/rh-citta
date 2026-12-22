// Texto do aviso de escala nova no celular (puro, testado em escala-aviso.test.mjs).
// A função escalaNoCelular junta as escalas que a pessoa ganhou nos últimos minutos:
// quem monta o mês inteiro de uma vez gera um aviso só ("📅 5 escalas novas"), porque todos
// usam a mesma etiqueta e o celular troca o aviso anterior pelo novo.
export const ESCALA_JANELA_MS = 3 * 60 * 1000;
const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

// "2026-12-27" -> "sáb 27/12"
export function shiftDayLabel(date) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || ""));
  if (!m) return "";
  const wd = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12)).getUTCDay();
  return DIAS[wd] + " " + m[3] + "/" + m[2];
}
const timeLabel = (s) => (s && s.start && s.end ? s.start + " às " + s.end : "");
const millis = (t) => (t && typeof t.toMillis === "function" ? t.toMillis() : t instanceof Date ? t.getTime() : typeof t === "number" ? t : NaN);

// Escalas que contam para o aviso: marcadas, de hoje em diante e criadas dentro da janela.
export function recentNewShifts(shifts, { today, now, windowMs = ESCALA_JANELA_MS }) {
  return (Array.isArray(shifts) ? shifts : [])
    .filter((s) => s && s.status === "scheduled" && typeof s.date === "string" && s.date >= today)
    .filter((s) => { const t = millis(s.createdAt); return Number.isFinite(t) && now - t <= windowMs && t - now <= windowMs; })
    .sort((a, b) => (a.date + (a.start || "")).localeCompare(b.date + (b.start || "")));
}

// Aviso para a escala que acabou de nascer (shift) + as outras novas da mesma pessoa (recent).
export function escalaNotice(shift, recent, today) {
  if (!shift || shift.status !== "scheduled" || typeof shift.date !== "string" || shift.date < today) return null;
  const list = Array.isArray(recent) && recent.length ? recent : [shift];
  const confirm = shift.responseStatus === "confirmed" ? "Toque para ver na Agenda." : "Toque para confirmar se vai.";
  if (list.length === 1) {
    const s = list[0];
    return {
      title: "📅 Nova escala: " + shiftDayLabel(s.date),
      body: [timeLabel(s), s.role ? String(s.role).slice(0, 40) : ""].filter(Boolean).join(" · ") + (timeLabel(s) || s.role ? ". " : "") + confirm,
      tag: "rh-citta-escala",
      url: "./",
    };
  }
  const days = list.map((s) => shiftDayLabel(s.date).split(" ")[1]);
  const shown = days.slice(0, 4).join(", ") + (days.length > 4 ? " e mais " + (days.length - 4) : "");
  return { title: "📅 " + list.length + " escalas novas", body: shown + ". " + confirm, tag: "rh-citta-escala", url: "./" };
}
