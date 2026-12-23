// Monta o evento da agenda do Google para uma reserva feita pela página pública (reservar.html).
// Puro (sem Google nem Firebase) para testar com `node --test`.

import { manualDescription, manualPeople, onlyRhLines } from "./reservas-parse.mjs";

export const CALENDAR_ID = "adegacitta@gmail.com";
export const TIME_ZONE = "America/Sao_Paulo";
export const EVENT_HOURS = 2;

// Id do evento = "rc" + id da reserva em hexadecimal (a agenda só aceita a-v e 0-9).
// Assim, se a função rodar duas vezes para a mesma reserva, a agenda recusa a cópia.
export function eventIdFor(reservationId) {
  return "rc" + Buffer.from(String(reservationId), "utf8").toString("hex");
}

function formatPhone(phone) {
  const d = String(phone || "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  if (d.length === 11) return "(" + d.slice(0, 2) + ") " + d.slice(2, 7) + "-" + d.slice(7);
  if (d.length === 10) return "(" + d.slice(0, 2) + ") " + d.slice(2, 6) + "-" + d.slice(6);
  return d;
}

// "2026-12-19" + "20:00" + 2h -> "2026-12-19T22:00:00" (vira o dia se passar da meia-noite).
export function addHours(date, time, hours) {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d, hh + hours, mm));
  return t.toISOString().slice(0, 19);
}

// Só reservas do site, válidas.
export function isValidCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

// Pedidos novos do site não têm horário (chegada entre 17h e 20h); os antigos têm `time`.
export function isSiteReservation(data) {
  return Boolean(data) && data.source === "site"
    && isValidCalendarDate(data.date)
    && (!data.time || /^([01]\d|2[0-3]):[0-5]\d$/.test(String(data.time)))
    && Number.isInteger(Number(data.people)) && Number(data.people) > 0;
}

// Pedido do site fica "(a confirmar)" na agenda até a equipe confirmar pelo WhatsApp.
export function eventSummary(data) {
  const name = String(data.name || "Cliente").replace(/[()]/g, "").trim().slice(0, 80);
  const people = Number(data.people);
  const timeLabel = data.time ? data.time + " - " : "";
  return "Reserva " + (data.status === "confirmed" ? "" : "(a confirmar) ") + timeLabel + name + " - " + people + (people === 1 ? " pessoa" : " pessoas");
}

// Formato igual ao das reservas digitadas na agenda ("Nome - N pessoas (obs)"),
// para a tela Reservas do RH ler a quantidade certinho.
export function buildEvent(reservationId, data) {
  const name = String(data.name || "Cliente").replace(/[()]/g, "").trim().slice(0, 80);
  const people = Number(data.people);
  const extras = [data.time, "WhatsApp " + formatPhone(data.phone), data.tableNumber ? "Mesa " + String(data.tableNumber).trim().slice(0, 20) : "", String(data.note || "").replace(/[()]/g, "").trim()]
    .filter(Boolean).join(" · ");
  return {
    id: eventIdFor(reservationId),
    summary: eventSummary(data),
    description: name + " - " + people + (people === 1 ? " pessoa" : " pessoas") + " (" + extras + ")\n\nFeita pelo site (RH Città)." +
      (data.accessibilityNeeded ? "\n\n♿ ACESSIBILIDADE — preparar salão" + (data.accessibilityNotes ? ": " + String(data.accessibilityNotes).slice(0, 200) : "") : ""),
    ...(data.time
      ? { start: { dateTime: data.date + "T" + data.time + ":00", timeZone: TIME_ZONE }, end: { dateTime: addHours(data.date, data.time, EVENT_HOURS), timeZone: TIME_ZONE } }
      : { start: { date: data.date }, end: { date: plusDays(data.date, 1) } }),
    extendedProperties: { private: { rhCittaReservationId: String(reservationId), rhCittaSource: "site" } },
    reminders: { useDefault: true }
  };
}


// Reserva manual cadastrada pelo RH. O ID determinístico evita duplicação em reexecuções.
export function isRhManualReservation(data) {
  return Boolean(data) && data.source === "rh_manual"
    && isValidCalendarDate(data.date)
    && (!data.time || /^([01]\d|2[0-3]):[0-5]\d$/.test(String(data.time)))
    && typeof data.name === "string" && data.name.trim().length >= 2
    && Number.isInteger(Number(data.people)) && Number(data.people) > 0;
}
export function isCalendarManagedReservation(data) {
  return isSiteReservation(data) || isRhManualReservation(data);
}
export function buildManualEvent(reservationId, data) {
  const name = String(data.name || "Cliente").replace(/[()]/g, "").trim().slice(0, 80);
  const people = Number(data.people);
  const extras = [data.time, data.phone ? "WhatsApp " + formatPhone(data.phone) : "", data.tableNumber ? "Mesa " + String(data.tableNumber).trim().slice(0, 20) : "", String(data.note || "").replace(/[()]/g, "").trim()]
    .filter(Boolean).join(" · ");
  const timing = data.time
    ? {
        start: { dateTime: data.date + "T" + data.time + ":00", timeZone: TIME_ZONE },
        end: { dateTime: addHours(data.date, data.time, EVENT_HOURS), timeZone: TIME_ZONE }
      }
    : { start: { date: data.date }, end: { date: plusDays(data.date, 1) } };
  return {
    id: eventIdFor(reservationId),
    summary: eventSummary({ ...data, status: "confirmed" }),
    description: name + " - " + people + (people === 1 ? " pessoa" : " pessoas") + (extras ? " (" + extras + ")" : "")
      + "\n\nCadastrada manualmente pelo RH Città." +
      (data.accessibilityNeeded ? "\n\n♿ ACESSIBILIDADE — preparar salão" + (data.accessibilityNotes ? ": " + String(data.accessibilityNotes).slice(0, 200) : "") : ""),
    ...timing,
    extendedProperties: { private: { rhCittaReservationId: String(reservationId), rhCittaSource: "rh_manual" } },
    reminders: { useDefault: true }
  };
}
export function reservationCalendarEvent(reservationId, data) {
  return data && data.source === "rh_manual" ? buildManualEvent(reservationId, data) : buildEvent(reservationId, data);
}
export function reservationChanged(before, after) {
  if (!before || !after || !isCalendarManagedReservation(after)) return false;
  return ["date","time","name","phone","people","note","status","accessibilityNeeded","accessibilityNotes","tableNumber"].some(key => before[key] !== after[key]);
}

// A gestão tocou em "Tentar sincronizar"? Compara o horário, não o objeto: cada leitura do Firestore cria um Timestamp
// novo, e comparar com !== fazia a função se chamar sem parar depois da primeira tentativa (23/12/2026).
export function syncRetryRequested(before, after) {
  const millis = value => value == null ? null : typeof value.toMillis === "function" ? value.toMillis() : Number(value);
  const next = millis(after?.calendarRetryAt);
  return next !== null && next !== millis(before?.calendarRetryAt);
}

// A reserva do site acabou de ser cancelada no RH?
export function becameCancelled(before, after) {
  return Boolean(before && after) && isCalendarManagedReservation(after) && before.status !== "cancelled" && after.status === "cancelled";
}

// A reserva do site acabou de ser confirmada no RH?
export function becameConfirmed(before, after) {
  return Boolean(before && after) && after.source === "site" && before.status !== "confirmed" && after.status === "confirmed";
}

// ---- Lotação: reservas digitadas direto na agenda também ocupam lugar na noite ----
// Mesma leitura da tela Reservas do RH (reservations.js): evento com "reserva" no título/descrição,
// quantidade = soma de "N pessoas" da descrição (ou do título). Eventos criados pelo site ficam de fora
// (já estão em reservation_counts).
export function isSiteEvent(event) {
  const meta = event && event.extendedProperties && event.extendedProperties.private;
  if (!meta || !meta.rhCittaReservationId) return false;
  // Site reservations already occupy reservation_counts; RH manual reservations must count here.
  return !meta.rhCittaSource || meta.rhCittaSource === "site";
}
// O evento diário RESERVAS também recebe linhas escritas pelo RH (reservas do site e manuais, que já
// estão no Firestore): só conta o que a equipe digitou. Evento só com linhas do RH não conta.
export function isCalendarReservation(event) {
  if (!event || event.status === "cancelled" || isSiteEvent(event) || onlyRhLines(event)) return false;
  return /reserva/i.test((event.summary || "") + "\n" + (event.description || ""));
}
export function peopleInEvent(event) {
  return manualPeople(event) || 0;
}
function plusDays(date, days) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
// Dias (São Paulo) em que o evento acontece; evento de dia inteiro pode ocupar vários dias.
export function eventDays(event) {
  if (event.start && event.start.date) {
    const days = [];
    const given = event.end && event.end.date;
    const end = given && given > event.start.date ? given : plusDays(event.start.date, 1);
    for (let d = event.start.date; d < end && days.length < 31; d = plusDays(d, 1)) days.push(d);
    return days;
  }
  if (event.start && event.start.dateTime) {
    return [new Date(event.start.dateTime).toLocaleDateString("en-CA", { timeZone: TIME_ZONE })];
  }
  return [];
}
// { "2026-12-19": { people: 22, reservations: 2 }, ... } só para datas entre from e to (inclusive).
export function calendarCountsByDate(events, from, to) {
  const counts = {};
  for (const event of events || []) {
    if (!isCalendarReservation(event)) continue;
    const people = peopleInEvent(event);
    for (const day of eventDays(event)) {
      if (day < from || day > to) continue;
      counts[day] = counts[day] || { people: 0, reservations: 0 };
      counts[day].people += people;
      counts[day].reservations += 1;
    }
  }
  return counts;
}
// Reservas manuais do RH viram linhas no evento RESERVAS, que a contagem acima desconta (para não
// contar site duas vezes). Elas não estão em reservation_counts (só o site está), então entram aqui,
// lidas do Firestore. Canceladas, liberadas ou recusadas não ocupam lugar.
export function addRhManualReservations(counts, reservations, from, to) {
  const result = { ...counts };
  for (const item of reservations || []) {
    if (!item || item.source !== "rh_manual" || ["cancelled", "released", "rejected"].includes(item.status)) continue;
    if (!isValidCalendarDate(item.date) || item.date < from || item.date > to) continue;
    const people = Number(item.people);
    if (!Number.isInteger(people) || people <= 0) continue;
    const day = result[item.date] ? { ...result[item.date] } : { people: 0, reservations: 0 };
    day.people += people;
    day.reservations += 1;
    result[item.date] = day;
  }
  return result;
}
// Quais documentos gravar: datas novas/alteradas e datas que ficaram sem reserva (vão para 0).
export function countChanges(counts, existing) {
  const changes = [];
  for (const [date, value] of Object.entries(counts)) {
    const old = existing[date];
    if (!old || old.people !== value.people || old.reservations !== value.reservations) changes.push({ date, ...value });
  }
  for (const [date, old] of Object.entries(existing)) {
    if (!counts[date] && (old.people || old.reservations)) changes.push({ date, people: 0, reservations: 0 });
  }
  return changes.sort((a, b) => a.date.localeCompare(b.date));
}
export { plusDays };

// ---- Importar automático (a cada 15 min, junto com a lotação) ----
// Mesma regra do botão Importar da tela Reservas (reservations.js): evento com "reserva" no texto,
// que não foi criado pelo RH; guarda só a parte digitada pela equipe. Só grava quando o evento mudou.
export function eventDateSP(event) {
  if (event && event.start && event.start.date) return event.start.date;
  if (event && event.start && event.start.dateTime) return new Date(event.start.dateTime).toLocaleDateString("en-CA", { timeZone: TIME_ZONE });
  return "";
}
export function isImportableEvent(event) {
  if (!event || !event.id || event.status === "cancelled" || isSiteEvent(event)) return false;
  const meta = event.extendedProperties && event.extendedProperties.private;
  if (meta && meta.rhCittaReservationId) return false;
  return /reserva/i.test((event.summary || "") + "\n" + (event.description || "")) && isValidCalendarDate(eventDateSP(event));
}
/** Campos do documento reservations/{event.id}; null quando nada mudou desde a última importação. */
export function importedReservationFields(event, previous) {
  const old = previous || null;
  const parsed = manualPeople(event);
  // Mesmo evento e mesma leitura: nada a gravar. Se só a leitura mudou (correção no RH), grava de novo.
  if (old && old.sourceUpdatedAt && old.sourceUpdatedAt === event.updated && old.source == null
    && (old.status === "cancelled" || (old.description === manualDescription(event) && Boolean(old.onlyRhLines) === onlyRhLines(event)))) return null;
  const people = old && old.peopleOverride === true ? old.people : parsed;
  // Ocultada no RH volta só se o evento mudou no Google depois disso.
  const status = old && old.status === "cancelled" && event.updated && event.updated !== old.sourceUpdatedAt
    ? "pending" : ((old && old.status) || "pending");
  return {
    googleEventId: event.id, googleCalendarId: CALENDAR_ID, date: eventDateSP(event),
    name: event.summary || "Reserva sem nome", description: manualDescription(event),
    onlyRhLines: onlyRhLines(event),
    people: Number.isFinite(Number(people)) && people !== null ? Number(people) : null,
    peopleParsed: parsed, peopleOverride: Boolean(old && old.peopleOverride === true),
    status, actualPeople: old && old.actualPeople != null ? old.actualPeople : null,
    allDay: Boolean(event.start && event.start.date), sourceUpdatedAt: event.updated || null
  };
}
/** Importadas (sem source) cujo evento sumiu da agenda: ficam canceladas. */
export function vanishedImportedIds(existing, events) {
  const alive = new Set((events || []).filter(isImportableEvent).map(event => event.id));
  return (existing || [])
    .filter(item => item && item.source == null && item.googleEventId && item.status !== "cancelled" && !alive.has(item.id))
    .map(item => item.id);
}

// Evento diário RESERVAS criado pela função quando ainda não existe no dia (pedido do Ronan, 20/12/2026:
// todo pedido aparece na agenda já como aguardando confirmação). Dia inteiro, título exato "RESERVAS".
// ID fixo por data: duas reservas do mesmo dia nunca criam dois eventos (a 2ª recebe 409 e usa o 1º).
export function dailyReservationsEventId(date) {
  return "rhcittareservas" + String(date || "").replace(/-/g, "");
}
// Entre os eventos do dia, qual é o RESERVAS a usar. Se houver mais de um (ex.: a função criou o dela
// porque não achou o da equipe), fica sempre o da equipe: assim as linhas novas não se espalham pelos dois.
// Aceita "RESERVA" no singular: em 21/12/2026 o evento da equipe estava "Reserva" e a função criou outro.
export function pickDailyReservationsEvent(items, date) {
  const own = dailyReservationsEventId(date);
  const found = (items || []).filter(item => item && item.status !== "cancelled" && /^reservas?$/i.test(String(item.summary || "").trim()));
  return found.find(item => item.id !== own) || found[0] || null;
}
export function buildDailyReservationsEvent(date) {
  return {
    id: dailyReservationsEventId(date),
    summary: "RESERVAS",
    description: "",
    start: { date },
    end: { date: plusDays(date, 1) },
    transparency: "transparent",
    extendedProperties: { private: { rhCittaDailyCreated: "1" } },
    reminders: { useDefault: false }
  };
}

