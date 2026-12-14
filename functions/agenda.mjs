// Monta o evento da agenda do Google para uma reserva feita pela página pública (reservar.html).
// Puro (sem Google nem Firebase) para testar com `node --test`.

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
export function isSiteReservation(data) {
  return Boolean(data) && data.source === "site"
    && /^\d{4}-\d{2}-\d{2}$/.test(String(data.date || ""))
    && /^([01]\d|2[0-3]):[0-5]\d$/.test(String(data.time || ""))
    && Number.isInteger(Number(data.people)) && Number(data.people) > 0;
}

// Pedido do site fica "(a confirmar)" na agenda até a equipe confirmar pelo WhatsApp.
export function eventSummary(data) {
  const name = String(data.name || "Cliente").replace(/[()]/g, "").trim().slice(0, 80);
  const people = Number(data.people);
  return "Reserva " + (data.status === "confirmed" ? "" : "(a confirmar) ") + data.time + " - " + name + " - " + people + (people === 1 ? " pessoa" : " pessoas");
}

// Formato igual ao das reservas digitadas na agenda ("Nome - N pessoas (obs)"),
// para a tela Reservas do RH ler a quantidade certinho.
export function buildEvent(reservationId, data) {
  const name = String(data.name || "Cliente").replace(/[()]/g, "").trim().slice(0, 80);
  const people = Number(data.people);
  const extras = [data.time, "WhatsApp " + formatPhone(data.phone), String(data.note || "").replace(/[()]/g, "").trim()]
    .filter(Boolean).join(" · ");
  return {
    id: eventIdFor(reservationId),
    summary: eventSummary(data),
    description: name + " - " + people + (people === 1 ? " pessoa" : " pessoas") + " (" + extras + ")\n\nFeita pelo site (RH Città).",
    start: { dateTime: data.date + "T" + data.time + ":00", timeZone: TIME_ZONE },
    end: { dateTime: addHours(data.date, data.time, EVENT_HOURS), timeZone: TIME_ZONE },
    extendedProperties: { private: { rhCittaReservationId: String(reservationId), rhCittaSource: "site" } },
    reminders: { useDefault: true }
  };
}

// A reserva do site acabou de ser cancelada no RH?
export function becameCancelled(before, after) {
  return Boolean(before && after) && after.source === "site" && before.status !== "cancelled" && after.status === "cancelled";
}

// A reserva do site acabou de ser confirmada no RH?
export function becameConfirmed(before, after) {
  return Boolean(before && after) && after.source === "site" && before.status !== "confirmed" && after.status === "confirmed";
}
