// Aviso de escala pelo WhatsApp sem custo: monta o link wa.me com a mensagem pronta.
// Quem envia é o RH, tocando em "Enviar" no próprio WhatsApp.

const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

// Converte o celular cadastrado para o formato internacional (55 + DDD + número).
// Retorna "" quando o número não parece um celular/fixo brasileiro válido.
export function normalizeWhatsAppPhone(raw) {
  let digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  digits = digits.replace(/^00/, "");
  if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) return digits;
  digits = digits.replace(/^0+/, "");
  if (digits.length === 10 || digits.length === 11) return "55" + digits;
  return "";
}

function shiftDateText(dateKey) {
  const [y, m, d] = String(dateKey || "").split("-").map(Number);
  if (!y || !m || !d) return "";
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay()];
  return weekday + ", " + String(d).padStart(2, "0") + "/" + String(m).padStart(2, "0");
}

export function buildShiftWhatsAppMessage({ name, date, start, end, role, appUrl } = {}) {
  const firstName = String(name || "").trim().split(/\s+/)[0];
  const lines = [
    (firstName ? "Oi, " + firstName + "!" : "Oi!") + " Você foi escalado(a) para trabalhar no Città.",
    "",
    "📅 " + shiftDateText(date),
  ];
  if (start && end) lines.push("🕒 " + start + " às " + end + (end < start ? " (termina no dia seguinte)" : ""));
  if (role) lines.push("📍 " + String(role).trim());
  lines.push("");
  lines.push("Confirme no app tocando em Vou ou Não vou" + (appUrl ? ": " + appUrl : "."));
  return lines.join("\n");
}

export function shiftWhatsAppLink(phone, message) {
  const number = normalizeWhatsAppPhone(phone);
  if (!number) return "";
  return "https://wa.me/" + number + "?text=" + encodeURIComponent(message);
}

// Uma mensagem só com todos os escalados do dia, para mandar no grupo da equipe.
export function buildDayGroupWhatsAppMessage({ date, people = [], appUrl } = {}) {
  const lines = ["📣 Escala do Città — " + shiftDateText(date), ""];
  for (const p of people) {
    const time = p.start && p.end ? p.start + " às " + p.end + (p.end < p.start ? " (dia seguinte)" : "") : "horário a combinar";
    lines.push("• " + String(p.name || "Freelancer").trim() + " — " + time + (p.role ? " — " + String(p.role).trim() : ""));
  }
  lines.push("");
  lines.push("Confirmem no app tocando em Vou ou Não vou" + (appUrl ? ": " + appUrl : "."));
  return lines.join("\n");
}

// Sem número: o WhatsApp abre para escolher a conversa ou o grupo.
export function groupWhatsAppLink(message) {
  return "https://wa.me/?text=" + encodeURIComponent(message);
}

// Freelancer fixo: uma mensagem só com todos os dias do mês em que a pessoa foi escalada.
export function buildMultiShiftWhatsAppMessage({ name, dates = [], start, end, role, appUrl } = {}) {
  const firstName = String(name || "").trim().split(/\s+/)[0];
  const lines = [
    (firstName ? "Oi, " + firstName + "!" : "Oi!") + " Você foi escalado(a) para trabalhar no Città nestes dias:",
    "",
  ];
  for (const date of [...dates].sort()) lines.push("📅 " + shiftDateText(date));
  if (start && end) { lines.push(""); lines.push("🕒 " + start + " às " + end + (end < start ? " (termina no dia seguinte)" : "")); }
  if (role) lines.push("📍 " + String(role).trim());
  lines.push("");
  lines.push("Confirme cada dia no app tocando em Vou ou Não vou" + (appUrl ? ": " + appUrl : "."));
  return lines.join("\n");
}
