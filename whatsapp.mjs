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
export function buildMultiShiftWhatsAppMessage({ name, dates = [], start, end, role, appUrl, confirmed = false } = {}) {
  const firstName = String(name || "").trim().split(/\s+/)[0];
  const lines = [
    (firstName ? "Oi, " + firstName + "!" : "Oi!") + " Você foi escalado(a) para trabalhar no Città nestes dias:",
    "",
  ];
  for (const date of [...dates].sort()) lines.push("📅 " + shiftDateText(date));
  if (start && end) { lines.push(""); lines.push("🕒 " + start + " às " + end + (end < start ? " (termina no dia seguinte)" : "")); }
  if (role) lines.push("📍 " + String(role).trim());
  lines.push("");
  lines.push((confirmed ? "Já está confirmado. Se não puder vir em algum dia, abra o app, toque no dia e em Não vou poder ir" : "Confirme no app: toque em Vou em todos. Se não puder algum dia, toque em Não vou nesse dia") + (appUrl ? ": " + appUrl : "."));
  return lines.join("\n");
}

function timeText(start, end) {
  return start && end ? start + " às " + end + (end < start ? " (termina no dia seguinte)" : "") : "";
}

// Aviso do mês: uma mensagem por pessoa com todos os dias dela no mês.
// Se todos os dias têm o mesmo horário/função, mostra uma vez só no fim.
export function buildMonthScheduleWhatsAppMessage({ name, monthLabel, shifts = [], appUrl } = {}) {
  const firstName = String(name || "").trim().split(/\s+/)[0];
  const sorted = [...shifts].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const sameTime = new Set(sorted.map(s => timeText(s.start, s.end))).size <= 1;
  const sameRole = new Set(sorted.map(s => String(s.role || "").trim())).size <= 1;
  const lines = [
    (firstName ? "Oi, " + firstName + "!" : "Oi!") + " Sua escala no Città" + (monthLabel ? " em " + monthLabel : "") + ":",
    "",
  ];
  for (const s of sorted) {
    const extra = [];
    if (!sameTime && timeText(s.start, s.end)) extra.push(timeText(s.start, s.end));
    if (!sameRole && s.role) extra.push(String(s.role).trim());
    lines.push("📅 " + shiftDateText(s.date) + (extra.length ? " — " + extra.join(" — ") : ""));
  }
  if (sameTime && sorted[0] && timeText(sorted[0].start, sorted[0].end)) { lines.push(""); lines.push("🕒 " + timeText(sorted[0].start, sorted[0].end)); }
  if (sameRole && sorted[0] && sorted[0].role) lines.push("📍 " + String(sorted[0].role).trim());
  lines.push("");
  const allConfirmed = sorted.length > 0 && sorted.every(s => s.responseStatus === "confirmed");
  lines.push((allConfirmed ? "Já está confirmado. Se não puder vir em algum dia, abra o app, toque no dia e em Não vou poder ir" : "Confirme no app: toque em Vou em todos. Se não puder algum dia, toque em Não vou nesse dia") + (appUrl ? ": " + appUrl : "."));
  return lines.join("\n");
}

// Escala do mês inteira para o grupo da equipe: dia por dia, quem trabalha.
export function buildMonthGroupWhatsAppMessage({ monthLabel, days = [], appUrl } = {}) {
  const lines = ["📣 Escala do Città" + (monthLabel ? " — " + monthLabel : ""), ""];
  for (const day of [...days].sort((a, b) => String(a.date).localeCompare(String(b.date)))) {
    lines.push("📅 " + shiftDateText(day.date) + ": " + day.people.map(p => String(p.name || "Freelancer").trim().split(/\s+/)[0]).join(", "));
  }
  lines.push("");
  lines.push("Confirmem no app: é só tocar em Vou em todos. Quem não puder algum dia toca em Não vou nesse dia" + (appUrl ? ": " + appUrl : "."));
  return lines.join("\n");
}

// Aviso de pagamento (13/12/2026): o RH toca no botão depois de "Marcar pago" e envia pelo WhatsApp.
// amountText já vem formatado (ex.: "R$ 200,50"); dates são AAAA-MM-DD dos dias pagos.
export function buildPaymentWhatsAppMessage({ name, amountText, dates = [], appUrl } = {}) {
  const firstName = String(name || "").trim().split(/\s+/)[0];
  const days = [...new Set(dates)].sort().map((key) => {
    const [, m, d] = String(key || "").split("-");
    return d && m ? d + "/" + m : "";
  }).filter(Boolean);
  const lines = [(firstName ? "Oi, " + firstName + "!" : "Oi!") + " Seu pagamento foi feito 💸", ""];
  lines.push("💰 " + String(amountText || "").trim());
  if (days.length) lines.push("📅 " + (days.length === 1 ? "Dia " + days[0] : days.length + " dias: " + days.join(", ")));
  lines.push("");
  lines.push("Os detalhes estão na aba Ganhos do app" + (appUrl ? ": " + appUrl : "."));
  lines.push("Obrigado pelo trabalho! 🍷");
  return lines.join("\n");
}
