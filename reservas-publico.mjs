// Página pública de reservas (reservar.html): regras puras, sem Firebase, para testar com `node --test`.
// Configuração em reservation_public/config (qualquer pessoa lê; só o RH grava).
// Ocupação em reservation_counts/{AAAA-MM-DD} = { date, people, lastReservationId } (só números, sem dados de cliente).

export const PUBLIC_RESERVATION_URL = "https://rh.cittaboteco.com.br/reservar.html";
export const DELIVERY_URL = "https://cittabotecodevinhos.saipos.com/home";
export const ADDRESS_URL = "https://maps.app.goo.gl/cRDLGqDh521WbKmFA";
export const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

// Sem horário marcado (pedido do Ronan, PR 147, 18/12/2026): o cliente escolhe só a data e pode chegar nesta janela.
// Pedidos antigos que ainda têm `time` continuam mostrando o horário escolhido.
export const ARRIVAL_WINDOW = "entre 17h e 20h";
export const ARRIVAL_WINDOW_SHORT = "17h–20h";

// Perguntas iniciais pedidas pelo Ronan (13/12/2026). Respostas em branco não aparecem para o cliente.
export const DEFAULT_FAQ = [
  { q: "Qual o horário de funcionamento?", a: "", hint: "Ex.: Quarta a sábado, das 18h à 0h. Domingo, das 12h às 18h." },
  { q: "Quem reserva ganha alguma coisa?", a: "", hint: "Ex.: Aniversariante do mês ganha uma taça de vinho (apresentar documento)." },
  { q: "Até que horas a mesa fica reservada?", a: "", hint: "Ex.: Seguramos a mesa até as 20h30." }
];

export const DEFAULT_CONFIG = {
  open: false,
  maxPeoplePerNight: 0,
  maxPeoplePerReservation: 15,
  times: ["18:00", "18:30", "19:00", "19:30", "20:00", "20:30", "21:00"],
  closedWeekdays: [],
  closedDates: {},
  daysAhead: 60,
  faq: DEFAULT_FAQ.map(({ q, a }) => ({ q, a }))
};

const TIME_RE = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function intIn(value, min, max, fallback) {
  const n = Number(value);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
}

// Dias sem expediente: { "AAAA-MM-DD": motivo }. O motivo é opcional ("") e aparece para o cliente.
export const CLOSED_REASON_MAX = 60;
export function normalizeClosedDates(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.keys(raw).filter(date => DATE_RE.test(date)).sort()
    .map(date => [date, typeof raw[date] === "string" ? raw[date].trim().slice(0, CLOSED_REASON_MAX) : ""]));
}
export function isClosedDate(closedDates, date) {
  return Object.prototype.hasOwnProperty.call(closedDates || {}, date);
}
// "Sem expediente" ou "Sem expediente (Natal)"; "" = dia normal.
export function closedDateLabel(closedDates, date) {
  if (!isClosedDate(closedDates, date)) return "";
  return "Sem expediente" + (closedDates[date] ? " (" + closedDates[date] + ")" : "");
}

// Junta o que veio do Firestore com os padrões e descarta lixo.
export function normalizeConfig(raw) {
  const data = raw && typeof raw === "object" ? raw : {};
  const times = Array.isArray(data.times) ? [...new Set(data.times.filter(t => TIME_RE.test(String(t))))].sort() : DEFAULT_CONFIG.times.slice();
  const closed = Array.isArray(data.closedWeekdays) ? [...new Set(data.closedWeekdays.map(Number).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : [];
  const faq = Array.isArray(data.faq)
    ? data.faq.map(item => ({ q: String(item?.q || "").trim().slice(0, 120), a: String(item?.a || "").trim().slice(0, 600) })).filter(item => item.q).slice(0, 10)
    : DEFAULT_CONFIG.faq.map(item => ({ ...item }));
  return {
    open: data.open === true,
    maxPeoplePerNight: intIn(data.maxPeoplePerNight, 0, 1000, 0),
    maxPeoplePerReservation: intIn(data.maxPeoplePerReservation, 1, 100, DEFAULT_CONFIG.maxPeoplePerReservation),
    times,
    closedWeekdays: closed,
    closedDates: normalizeClosedDates(data.closedDates),
    daysAhead: intIn(data.daysAhead, 1, 180, DEFAULT_CONFIG.daysAhead),
    faq
  };
}

// "18:00, 18h30 19:00" -> ["18:00","18:30","19:00"]
export function parseTimesText(text) {
  const out = [];
  String(text || "").split(/[\s,;]+/).forEach(part => {
    const m = part.trim().match(/^(\d{1,2})(?:[:h](\d{2})?)?h?$/i);
    if (!m) return;
    const hh = Number(m[1]), mm = Number(m[2] || 0);
    if (hh > 23 || mm > 59) return;
    out.push(String(hh).padStart(2, "0") + ":" + String(mm).padStart(2, "0"));
  });
  return [...new Set(out)].sort();
}

export function weekdayOf(date) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function addDays(date, days) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function saoPauloToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

// Pedido para o próprio dia só até as 20h de São Paulo (pedido do Ronan, 24/12/2026). As regras do Firestore
// conferem o mesmo horário (reservationDateOk): mudar aqui exige mudar e publicar lá também.
export const SAME_DAY_CUTOFF_HOUR = 20;
export const SAME_DAY_CLOSED = "As reservas para hoje encerraram às " + SAME_DAY_CUTOFF_HOUR + "h. Escolha outra data.";
export function sameDayClosed(now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", hour: "2-digit", hourCycle: "h23" }).format(now));
  return hour >= SAME_DAY_CUTOFF_HOUR;
}

export function onlyDigits(value) { return String(value || "").replace(/\D/g, ""); }

// Quantas pessoas ainda cabem na noite (nunca negativo).
export function remainingSeats(config, booked) {
  return Math.max(0, (Number(config.maxPeoplePerNight) || 0) - (Number(booked) || 0));
}

// Noite lotada (decisão do Ronan, 20/12/2026): o pedido é aceito mesmo assim, mas o cliente é
// avisado da situação e de que a equipe do boteco confirma pelo WhatsApp. "" = cabe na noite.
export const FULL_NIGHT_HINT = "A capacidade prevista para esta data já foi atingida. Você ainda pode enviar o pedido: a equipe do boteco vai verificar a disponibilidade e confirmar pelo WhatsApp.";
export const FULL_NIGHT_DONE = "Atenção: esta data já está com a capacidade prevista no limite. Recebemos seu pedido mesmo assim, e a equipe do boteco vai verificar a disponibilidade e confirmar pelo WhatsApp.";
export function fullNightNotice(config, booked, people = 0) {
  if (!(Number(config.maxPeoplePerNight) > 0)) return "";
  return remainingSeats(config, booked) < Math.max(1, Number(people) || 0) ? FULL_NIGHT_DONE : "";
}

// Por que a data não pode ser escolhida ("" = pode). todayClosed = já passou do horário limite para hoje.
export function dateProblem(config, date, today, todayClosed = false) {
  if (!DATE_RE.test(String(date || ""))) return "Escolha a data.";
  if (date < today) return "Escolha uma data a partir de hoje.";
  if (date > addDays(today, config.daysAhead)) return "Aceitamos reservas para até " + config.daysAhead + " dias.";
  if (isClosedDate(config.closedDates, date)) return "Não vamos abrir em " + formatDateBR(date) + (config.closedDates[date] ? " (" + config.closedDates[date] + ")" : "") + ". Escolha outra data.";
  if (config.closedWeekdays.includes(weekdayOf(date))) return "Não abrimos nesse dia da semana. Escolha outra data.";
  if (todayClosed && date === today) return SAME_DAY_CLOSED;
  return "";
}

// Valida o formulário. Devolve { ok, errors, data }.
export function validateReservation(form, config, today, booked, todayClosed = false) {
  const errors = [];
  const name = String(form.name || "").trim().replace(/\s+/g, " ");
  const phone = onlyDigits(form.phone);
  const people = Number(form.people);
  const note = String(form.note || "").trim().slice(0, 140);
  const accessibilityNeeded = form.accessibilityNeeded === true;
  const accessibilityNotes = accessibilityNeeded ? String(form.accessibilityNotes || "").trim().slice(0, 200) : "";
  if (!config.open || config.maxPeoplePerNight < 1) errors.push("As reservas pelo site estão fechadas no momento.");
  if (name.length < 2 || name.length > 80) errors.push("Informe seu nome.");
  if (phone.length < 10 || phone.length > 13) errors.push("Informe um WhatsApp com DDD.");
  const dp = dateProblem(config, form.date, today, todayClosed);
  if (dp) errors.push(dp);
  if (!Number.isInteger(people) || people < 1) errors.push("Informe quantas pessoas.");
  else if (people > config.maxPeoplePerReservation) errors.push("Para mais de " + config.maxPeoplePerReservation + " pessoas, fale com a gente no WhatsApp.");

  if (form.privacy !== true) errors.push("Autorize o uso do nome e telefone para a reserva.");
  return {
    ok: errors.length === 0,
    errors,
    data: { name, phone, date: form.date, people, note, accessibilityNeeded, accessibilityNotes }
  };
}

export function publicFaq(config) {
  return config.faq.filter(item => item.q && item.a);
}

export function formatDateBR(date) {
  const [y, m, d] = date.split("-").map(Number);
  return WEEKDAYS[weekdayOf(date)] + ", " + String(d).padStart(2, "0") + "/" + String(m).padStart(2, "0") + "/" + y;
}

export function formatPhoneBR(phone) {
  const d = onlyDigits(phone).replace(/^55(?=\d{10,11}$)/, "");
  if (d.length === 11) return "(" + d.slice(0, 2) + ") " + d.slice(2, 7) + "-" + d.slice(7);
  if (d.length === 10) return "(" + d.slice(0, 2) + ") " + d.slice(2, 6) + "-" + d.slice(6);
  return d;
}

export function whatsappLink(phone) {
  const d = onlyDigits(phone);
  return "https://wa.me/" + (d.length <= 11 ? "55" + d : d);
}

// Texto para a resposta automática do WhatsApp Business.
export function autoReplyText(url = PUBLIC_RESERVATION_URL) {
  return [
    "Olá! Obrigado por falar com o Città Boteco de Vinhos 🍷",
    "",
    "📅 Reservas (e dúvidas sobre horário e reserva): " + url,
    "🛵 Delivery: " + DELIVERY_URL,
    "📍 Endereço: " + ADDRESS_URL,
    "",
    "Se precisar de algo mais, é só escrever aqui que respondemos assim que possível."
  ].join("\n");
}

// Mensagem de confirmação que a equipe manda pelo WhatsApp (pedido feito no site).
// holdText = resposta de "até que horas segura a mesa", se houver.
export function confirmationMessage(reservation, holdText = "") {
  const first = String(reservation.name || "").trim().split(/\s+/)[0] || "";
  const people = Number(reservation.people) || 0;
  const when = reservation.time
    ? ": " + formatDateBR(reservation.date) + " às " + reservation.time + ", "
    : " para " + formatDateBR(reservation.date) + ", com chegada *" + ARRIVAL_WINDOW + "*, ";
  return [
    "Olá" + (first ? ", " + first : "") + "! Aqui é do Città Boteco de Vinhos 🍷",
    "Sua reserva está *confirmada*" + when + people + (people === 1 ? " pessoa." : " pessoas."),
    holdText ? holdText : "",
    "Se precisar mudar ou cancelar, é só responder aqui. Até lá!"
  ].filter(Boolean).join("\n");
}

// Sem telefone (ex.: reserva manual sem WhatsApp): abre o WhatsApp para escolher o contato.
export function confirmationLink(reservation, holdText = "") {
  const phone = onlyDigits(reservation.phone);
  return (phone ? whatsappLink(phone) : "https://wa.me/") + "?text=" + encodeURIComponent(confirmationMessage(reservation, holdText));
}

// Resposta da dúvida "até que horas segura a mesa" (para a mensagem e a tela final).
export function holdAnswer(config) {
  const item = (config.faq || []).find(entry => entry.a && /segura|reservad|toler/i.test(entry.q));
  return item ? item.a : "";
}

// Lembrete no dia da reserva (a equipe manda pelo WhatsApp para diminuir quem não aparece).
// Serve para pedidos do site e para reservas da agenda (sem telefone: abre o WhatsApp para escolher o contato).
export function reminderMessage(reservation, holdText = "") {
  let first = String(reservation.name || "").trim().split(/\s+/)[0] || "";
  if (!/\p{L}/u.test(first)) first = "";
  else if (first === first.toUpperCase()) first = first.charAt(0) + first.slice(1).toLowerCase();
  const people = Number(reservation.people) || 0;
  const when = reservation.time ? "hoje às " + reservation.time : "hoje, " + ARRIVAL_WINDOW;
  return [
    "Olá" + (first ? ", " + first : "") + "! Aqui é do Città Boteco de Vinhos 🍷",
    "Passando para lembrar da sua reserva: te esperamos *" + when + "*" + (people ? " (" + people + (people === 1 ? " pessoa)." : " pessoas).") : "."),
    holdText ? holdText : "",
    "Se mudar alguma coisa, é só responder aqui. Até mais tarde!"
  ].filter(Boolean).join("\n");
}

// Telefone escrito no texto da agenda, ex.: "Ana (19) 99999-1234 - 4 pessoas".
export function phoneInText(text) {
  const match = String(text || "").match(/(?:\+?55\s*)?\(?\d{2}\)?[\s.-]*9?\d{4}[\s.-]?\d{4}/);
  if (!match) return "";
  const d = onlyDigits(match[0]).replace(/^55(?=\d{10,11}$)/, "");
  return d.length === 10 || d.length === 11 ? d : "";
}

export function reminderLink(reservation, holdText = "") {
  const text = "?text=" + encodeURIComponent(reminderMessage(reservation, holdText));
  const phone = onlyDigits(reservation.phone);
  return (phone ? whatsappLink(phone) : "https://wa.me/") + text;
}

function firstName(reservation) {
  return String(reservation.name || "").trim().split(/\s+/)[0] || "";
}
function greeting(reservation) {
  const first = firstName(reservation);
  return "Olá" + (first ? ", " + first : "") + "! Aqui é do Città Boteco de Vinhos 🍷";
}
function requestedLabel(reservation) {
  return formatDateBR(reservation.date) + (reservation.time ? " às " + reservation.time : "");
}

// Recusa de um pedido do site que ainda não foi confirmado.
export function rejectionMessage(reservation) {
  return [
    greeting(reservation),
    "Agradecemos pelo seu pedido de reserva para " + requestedLabel(reservation) + ".",
    "Infelizmente, não conseguiremos receber vocês nessa data.",
    "Esperamos ter a oportunidade de receber vocês em outra ocasião!"
  ].join("\n");
}

// Cancelamento, pela casa, de uma reserva que já estava confirmada.
export function cancellationMessage(reservation) {
  return [
    greeting(reservation),
    "Precisamos cancelar sua reserva para " + requestedLabel(reservation) + ".",
    "Pedimos desculpas pelo transtorno. Se quiser, podemos ver outra data por aqui.",
    "Agradecemos pela compreensão."
  ].join("\n");
}

// Sugestão de outra data para um pedido que não dá para confirmar como veio.
export function alternativeMessage(reservation, alternative) {
  return [
    greeting(reservation),
    "Sobre seu pedido de reserva para " + requestedLabel(reservation) + ", infelizmente não conseguimos confirmar essa data.",
    "Podemos oferecer: " + String(alternative || "").trim() + ".",
    "Vocês podem chegar " + ARRIVAL_WINDOW + ". Essa alternativa também depende da confirmação de vocês. Pode nos responder por aqui?"
  ].join("\n");
}

export function messageLink(phone, message) {
  return whatsappLink(phone) + "?text=" + encodeURIComponent(message);
}
