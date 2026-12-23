// Cadastro de clientes das reservas: regras puras, sem Firebase, para testar com `node --test`.
// A lista é montada na hora a partir de `reservations` (site e manuais do RH). A coleção `customers`
// guarda só o que a gestão digita: { name, phone, birthday "MM-DD", notes } em customers/{telefone}.
import { onlyDigits, addDays, phoneInText, weekdayOf } from "./reservas-publico.mjs";
import { parseReservationGuests, withoutPhone, withoutTotalLine } from "./reservas-parse.mjs?v=20261223-duplicadas2";

// Até esta data o formulário do site prometia usar nome e WhatsApp "só para esta reserva".
// Pedidos do site enviados antes dela não põem ninguém no cadastro; só contam para quem a gestão já salvou.
// Ajustar para o dia da publicação do texto novo.
export const SITE_CUSTOMERS_SINCE = "2026-12-23T00:00:00-03:00";
export const CUSTOMER_HISTORY_DAYS = 365;

// Mesma pessoa com ou sem 55, espaços ou traços. "" = sem telefone que sirva de chave.
export function customerKey(phone) {
  const d = onlyDigits(phone).replace(/^55(?=\d{10,11}$)/, "");
  return d.length === 10 || d.length === 11 ? d : "";
}

function millis(value) {
  if (value == null) return null;
  if (typeof value.toMillis === "function") return value.toMillis();
  const n = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(n) ? n : null;
}

export function historyStart(today) { return addDays(today, -CUSTOMER_HISTORY_DAYS); }

function belongs(reservation, profile, since) {
  const removedAt = millis(profile?.removedAt);
  const created = millis(reservation.createdAt);
  if (reservation.source === "site") {
    // Pedido antigo: conta só se a gestão salvou o cadastro (Ronan, 23/12/2026).
    if ((created === null || created < since) && !profile?.name) return false;
  } else if (reservation.source !== "rh_manual" && reservation.source !== "agenda") return false;
  // Cliente excluído só volta se fizer uma reserva nova depois da exclusão.
  return removedAt === null || (created !== null && created > removedAt);
}

// Presença marcada pela gestão na lista do dia (campo `attendance`): "came", "no_show" ou "" = não marcada.
// O status não muda: "confirmed" continua valendo para agenda, lotação e equipe. "arrived" é o jeito antigo de "veio".
export function attendanceOf(reservation) {
  if (reservation.attendance === "came" || reservation.attendance === "no_show") return reservation.attendance;
  return reservation.status === "arrived" ? "came" : "";
}

// Só dá para marcar reserva confirmada, do dia ou de dias passados, que tenha um cliente só (site, manual do RH e grupo da agenda já separado).
export function canMarkAttendance(reservation, today) {
  return (reservation.source === "site" || reservation.source === "rh_manual" || reservation.source === "agenda")
    && (reservation.status === "confirmed" || reservation.status === "arrived")
    && Boolean(reservation.date) && reservation.date <= today;
}

// Grupos digitados no evento RESERVAS, um item por cliente. O que a gestão marca no RH fica em
// `guestInfo[guestKey]` da reserva importada: { attendance, phone, feedbackAskedAt }. A chave é o nome
// (e a ordem, se repetir), para não se perder quando a linha muda de lugar, de quantidade ou ganha telefone.
export function agendaGuests(reservation) {
  if (reservation.source) return [];
  const seen = new Map();
  return parseReservationGuests(withoutTotalLine(reservation.description)).map(guest => {
    const contact = contactFromText(guest.name, guest.note);
    const base = fold(contact.name) || contact.phone;
    const order = seen.get(base) || 0;
    seen.set(base, order + 1);
    const guestKey = base + "#" + order;
    const info = reservation.guestInfo?.[guestKey] || {};
    const active = guest.people && base && reservation.status !== "cancelled" && reservation.status !== "released";
    return {
      id: reservation.id + "|" + guestKey, reservationId: reservation.id, guestKey, source: "agenda",
      name: contact.name || guest.name, note: withoutPhone(guest.note), people: guest.people, date: reservation.date, status: active ? "confirmed" : "cancelled",
      phone: customerKey(info.phone) || contact.phone, phoneTyped: Boolean(customerKey(info.phone)), phoneInLine: contact.phone,
      attendance: info.attendance || "", feedbackAskedAt: info.feedbackAskedAt || null,
      createdAt: reservation.date ? reservation.date + "T00:00:00-03:00" : null
    };
  });
}

// Quantas reservas o item vale nas contagens: na agenda, uma por cliente com quantidade; nas outras, uma.
export function reservationUnits(reservation) {
  return agendaGuests(reservation).filter(guest => guest.people).length || 1;
}

// Troca cada reserva da agenda pelos grupos dela que a gestão já tratou: marcados "Veio"/"Não veio" ou com telefone posto à mão.
export function withAgendaGuests(reservations) {
  return reservations.flatMap(item => item.source ? [item] : agendaGuests(item).filter(guest => attendanceOf(guest) || guest.phoneTyped));
}

// reservations: docs de `reservations`; profiles: docs de `customers` com id = telefone.
export function buildCustomers(reservations, profiles, today, since = SITE_CUSTOMERS_SINCE) {
  const sinceMs = millis(since);
  const profileByKey = new Map(profiles.map(profile => [profile.id, profile]));
  const groups = new Map();
  withAgendaGuests(reservations).forEach(reservation => {
    const key = customerKey(reservation.phone);
    if (!key || !belongs(reservation, profileByKey.get(key), sinceMs)) return;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(reservation);
  });
  profiles.forEach(profile => { if (profile.name && !groups.has(profile.id)) groups.set(profile.id, []); });
  return [...groups].map(([key, items]) => {
    const profile = profileByKey.get(key) || {};
    const history = items.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const latest = items.slice().sort((a, b) => (millis(b.createdAt) ?? Infinity) - (millis(a.createdAt) ?? Infinity))[0];
    // Visita: marcada "veio", ou confirmada de dia passado sem marcação. "Não veio" conta como falta.
    const marked = history.filter(item => canMarkAttendance(item, today));
    const past = marked.filter(item => attendanceOf(item) === "came" || (item.date < today && !attendanceOf(item)));
    const missed = marked.filter(item => attendanceOf(item) === "no_show");
    const next = history.filter(item => item.date >= today && item.status !== "cancelled" && item.status !== "released"
      && !(item.date === today && attendanceOf(item))).pop();
    return {
      key, name: profile.name || latest?.name || "Cliente", birthday: profile.birthday || "", notes: profile.notes || "",
      visits: past.length, missed: missed.length, lastDate: past[0]?.date || "", nextDate: next?.date || "", history
    };
  }).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

function fold(text) {
  return String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/\s+/g, " ");
}

export function searchCustomers(customers, text) {
  const term = fold(text);
  if (!term) return customers;
  const digits = /^[\d\s()+.-]+$/.test(term) ? onlyDigits(term) : "";
  return customers.filter(item => fold(item.name).includes(term) || (digits && item.key.includes(digits)));
}

// Telefone para completar a reserva nova: só quando um único cliente tem exatamente esse nome.
export function phoneForName(customers, name) {
  const term = fold(name);
  const found = term ? customers.filter(item => fold(item.name) === term) : [];
  return found.length === 1 ? found[0].key : "";
}

// Linha da agenda, ex.: "Paula +55 19 99999-1234": separa o nome do telefone escrito junto.
export function contactFromText(name, note = "") {
  const clean = String(name || "").replace(/(?:\+?55\s*)?\(?\d{2}\)?[\s.-]*9?\d{4}[\s.-]?\d{4}/, "").replace(/\s+/g, " ").trim();
  return { name: clean, phone: phoneInText(name + " " + note) };
}

// Cliente de uma reserva: pelo WhatsApp; sem WhatsApp, só se um único cliente tiver exatamente esse nome.
export function findCustomer(customers, contact) {
  const phone = customerKey(contact.phone);
  const key = phone || phoneForName(customers, contact.name);
  return { customer: customers.find(item => item.key === key) || null, byName: !phone && Boolean(key) };
}

// Pedido do site feito quando o formulário prometia usar os dados "só para esta reserva".
export function askedBeforeNotice(reservation, since = SITE_CUSTOMERS_SINCE) {
  const created = millis(reservation.createdAt);
  return reservation.source === "site" && (created === null || created < millis(since));
}

// "5/3" ou "05-03" -> "03-05" (mês-dia). "" = vazio; null = inválido.
export function parseBirthday(text) {
  const value = String(text || "").trim();
  if (!value) return "";
  const m = value.match(/^(\d{1,2})[/.\-\s](\d{1,2})$/);
  if (!m) return null;
  const day = Number(m[1]), month = Number(m[2]);
  if (month < 1 || month > 12 || day < 1 || day > new Date(Date.UTC(2024, month, 0)).getUTCDate()) return null;
  return String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
}

export function formatBirthday(value) {
  return /^\d{2}-\d{2}$/.test(String(value || "")) ? value.slice(3) + "/" + value.slice(0, 2) : "";
}

// Quantos dias faltam para o aniversário "MM-DD" (0 = hoje; null = sem data). 29/02 vale 28/02 em ano comum.
export function daysToBirthday(birthday, today) {
  if (!formatBirthday(birthday)) return null;
  const [month, day] = birthday.split("-").map(Number), year = Number(today.slice(0, 4));
  const dayIn = y => Date.UTC(y, month - 1, Math.min(day, new Date(Date.UTC(y, month, 0)).getUTCDate()));
  const now = Date.parse(today), next = dayIn(year) >= now ? dayIn(year) : dayIn(year + 1);
  return Math.round((next - now) / 86400000);
}

// Aniversariantes de hoje até daqui a `days` dias, do mais próximo ao mais distante.
export const BIRTHDAY_DAYS = 30;
export function upcomingBirthdays(customers, today, days = BIRTHDAY_DAYS) {
  return customers.map(item => ({ ...item, daysLeft: daysToBirthday(item.birthday, today) }))
    .filter(item => item.daysLeft !== null && item.daysLeft <= days)
    .sort((a, b) => a.daysLeft - b.daysLeft || a.name.localeCompare(b.name, "pt-BR"));
}

// Datas "MM-DD" para buscar em `customers` quem faz aniversário hoje.
export function birthdayKeys(today) {
  const key = today.slice(5);
  return key === "02-28" && daysToBirthday("02-29", today) === 0 ? [key, "02-29"] : [key];
}

// Aviso da tela Hoje. null = ninguém faz aniversário.
export function birthdayNotice(names) {
  const list = names.filter(Boolean).sort((a, b) => a.localeCompare(b, "pt-BR"));
  if (!list.length) return null;
  const more = list.length - 3;
  return {
    title: list.length === 1 ? "Hoje é aniversário de " + list[0] : list.length + " clientes fazem aniversário hoje",
    detail: (list.length === 1 ? "" : list.slice(0, 3).join(", ") + (more > 0 ? " e mais " + more : "") + ". ") + "Toque para dar parabéns pelo WhatsApp"
  };
}

// Sem brinde nem desconto: a casa não definiu nenhum. A gestão revisa e envia no próprio WhatsApp.
export function birthdayMessage(name) {
  const first = String(name || "").trim().split(/\s+/)[0];
  return [
    (first ? "Oi, " + first + "!" : "Oi!") + " Aqui é do Città Boteco de Vinhos 🍷",
    "Hoje é o seu dia, e passamos para desejar um feliz aniversário! 🎉",
    "Um abraço de toda a equipe."
  ].join("\n");
}

// Depois da visita: quem foi marcado "Veio" nos últimos dias recebe um agradecimento com pedido de opinião.
export const FOLLOWUP_DAYS = 7;
// O mesmo cliente não recebe outro pedido dentro deste prazo (campo `feedbackAskedAt` na reserva).
export const FOLLOWUP_REST_DAYS = 90;
// Link "Pedir avaliações" do Perfil da Empresa no Google (enviado pelo Ronan em 22/12/2026): abre direto a avaliação do Città.
export const REVIEW_URL = "https://search.google.com/local/writereview?placeid=ChIJ9aa4nJOByJQRBQXkcl9IstY";

// Datas de visita que ainda valem o pedido: de ontem até FOLLOWUP_DAYS dias atrás.
export function followUpDates(today) {
  return Array.from({ length: FOLLOWUP_DAYS }, (_, i) => addDays(today, -1 - i));
}
export function followUpRestStart(now = Date.now()) { return new Date(now - FOLLOWUP_REST_DAYS * 86400000); }

// customers: saída de buildCustomers. Um item por cliente, com a visita mais recente; `asked` = pedido já aberto.
// Entram todos os que vieram, sem escolher quem gostou: o Google proíbe pedir avaliação só a clientes satisfeitos.
export function followUps(customers, today, now = Date.now()) {
  const dates = followUpDates(today), rest = followUpRestStart(now).getTime();
  return customers.flatMap(item => {
    const visit = item.history.find(r => dates.includes(r.date) && canMarkAttendance(r, today) && attendanceOf(r) === "came");
    if (!visit) return [];
    const recent = item.history.find(r => (millis(r.feedbackAskedAt) ?? 0) > rest);
    if (recent && !dates.includes(recent.date)) return [];
    return [{ key: item.key, name: item.name, date: visit.date, reservationId: (recent || visit).id, asked: Boolean(recent) }];
  }).sort((a, b) => a.asked - b.asked || b.date.localeCompare(a.date) || a.name.localeCompare(b.name, "pt-BR"));
}

// Aviso da tela Hoje. null = ninguém para agradecer.
export function followUpNotice(items) {
  const count = items.filter(item => !item.asked).length;
  if (!count) return null;
  return {
    title: count === 1 ? "1 cliente para agradecer pela visita" : count + " clientes para agradecer pela visita",
    detail: "Toque para pedir a opinião pelo WhatsApp"
  };
}

const VISIT_DAY = ["no domingo", "na segunda", "na terça", "na quarta", "na quinta", "na sexta", "no sábado"];
// Igual para todos, sem brinde em troca e sem pedir nota: são as regras do Google para pedir avaliação.
export function followUpMessage(name, date) {
  const first = String(name || "").trim().split(/\s+/)[0];
  return [
    (first ? "Oi, " + first + "!" : "Oi!") + " Aqui é do Città Boteco de Vinhos 🍷",
    "Obrigado pela visita " + VISIT_DAY[weekdayOf(date)] + "! Como foi a experiência de vocês? Pode responder por aqui, inclusive com o que podemos melhorar.",
    "Se quiser, conte também no Google como foi. Sua opinião sincera ajuda a casa e quem ainda não conhece: " + REVIEW_URL
  ].join("\n\n");
}

// Confere o formulário da gestão. Devolve { error, data }.
export function validateCustomer(form) {
  const name = String(form.name || "").trim().replace(/\s+/g, " ");
  const birthday = parseBirthday(form.birthday);
  if (name.length < 2 || name.length > 80) return { error: "Informe o nome do cliente." };
  if (birthday === null) return { error: "Aniversário deve ser dia e mês, como 05/03." };
  return { error: "", data: { name, birthday, notes: String(form.notes || "").trim().slice(0, 300) } };
}
