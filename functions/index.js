// Funções do RH Città (plano Blaze):
// 1) reservas do site e reservas manuais do RH -> evento na agenda do Google adegacitta@gmail.com;
// 1b) a cada 15 min, soma as reservas digitadas direto na agenda (lotação do site conta site + agenda);
// 2) XP novo -> aviso no celular do colaborador que ligou os avisos (xpNoCelular);
// 3) Academia: corrige a avaliação no servidor e credita XP e R$ por aula (academiaCorrigir).
// A agenda precisa estar compartilhada com a conta de serviço da função ("Fazer alterações nos eventos").
// Passo a passo: docs/RESERVAS-AGENDA.md
import { setGlobalOptions } from "firebase-functions/v2";
import { onDocumentCreated, onDocumentUpdated, onDocumentWritten } from "firebase-functions/v2/firestore";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { defineString } from "firebase-functions/params";
import { logger } from "firebase-functions";
import { initializeApp } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { GoogleAuth } from "google-auth-library";
import { CALENDAR_ID, eventIdFor, eventSummary, isCalendarManagedReservation, reservationCalendarEvent, reservationChanged, becameCancelled, becameConfirmed,
  calendarCountsByDate, countChanges, plusDays, TIME_ZONE } from "./agenda.mjs";
import { xpNotice, DEAD_TOKEN_CODES } from "./xp-aviso.mjs";
import { corrigirAvaliacao, AcademyError } from "./academia-servidor.mjs";

// Região = mesma do banco Firestore (o script de publicação descobre e grava em .env).
const REGION = defineString("RESERVAS_REGIAO", { default: "southamerica-east1" });
// Poucas instâncias e pouca memória: custo perto de zero.
setGlobalOptions({ region: REGION, memory: "256MiB", maxInstances: 2, timeoutSeconds: 30 });

initializeApp();
const auth = new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/calendar.events"] });
const BASE = "https://www.googleapis.com/calendar/v3/calendars/" + encodeURIComponent(CALENDAR_ID) + "/events";

async function calendar(method, url, data) {
  const client = await auth.getClient();
  return client.request({ method, url, data, validateStatus: () => true });
}


// Projeção mínima das reservas para a equipe: sem WhatsApp, observações ou dados administrativos.
async function refreshStaffReservations(date) {
  if (typeof date !== "string" || date.length !== 10 || date[4] !== "-" || date[7] !== "-") return;
  const db = getFirestore();
  const snap = await db.collection("reservations").where("date", "==", date).get();
  const items = snap.docs.map(item => ({ id: item.id, ...item.data() }))
    .filter(item => item.status !== "cancelled" && item.status !== "released" && (item.source !== "site" || item.status === "confirmed"))
    .map(item => ({
      id: item.id,
      name: String(item.name || "Reserva").slice(0, 80),
      people: Number.isInteger(Number(item.people)) && Number(item.people) > 0 ? Number(item.people) : null,
      tableNumber: String(item.tableNumber || "").trim().slice(0, 20)
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const ref = db.doc("staff_reservations/" + date);
  if (!items.length) {
    await ref.delete();
    return;
  }
  await ref.set({ date, items, updatedAt: FieldValue.serverTimestamp() });
}

export const reservasEquipeAtualizadas = onDocumentWritten("reservations/{reservationId}", async event => {
  const before = event.data?.before?.data();
  const after = event.data?.after?.data();
  const dates = [...new Set([before?.date, after?.date].filter(Boolean))];
  await Promise.all(dates.map(refreshStaffReservations));
});

export const reservaNaAgenda = onDocumentCreated("reservations/{reservationId}", async event => {
  const data = event.data && event.data.data();
  const id = event.params.reservationId;
  if (!isCalendarManagedReservation(data)) return;
  const res = await calendar("POST", BASE, reservationCalendarEvent(id, data));
  // 409 = já criado numa tentativa anterior (mesmo id): está tudo certo.
  if (res.status !== 200 && res.status !== 409) {
    logger.error("Agenda recusou a reserva", { id, status: res.status, body: res.data });
    await event.data.ref.update({ calendarError: "Agenda respondeu " + res.status, calendarSyncStatus: "error" }).catch(() => {});
    if (res.status >= 500 || res.status === 429) throw new Error("Agenda indisponível (" + res.status + ")");
    return;
  }
  await event.data.ref.update({
    googleEventId: eventIdFor(id), googleCalendarId: CALENDAR_ID,
    calendarSyncedAt: FieldValue.serverTimestamp(), calendarSyncStatus: "synced", calendarError: FieldValue.delete()
  });
  logger.info("Reserva na agenda", { id, date: data.date, time: data.time, people: data.people });
});

// Reserva do site mudou no RH: confirmada -> tira o "(a confirmar)" do título; cancelada -> apaga o evento.
// (O nome ficou do primeiro uso; trocar o nome apagaria e recriaria a função.)
export const reservaCanceladaNaAgenda = onDocumentUpdated("reservations/{reservationId}", async event => {
  const before = event.data.before.data();
  const after = event.data.after.data();
  const id = event.params.reservationId;
  if (!isCalendarManagedReservation(after)) return;

  const retryCancellation = after.source === "rh_manual" && after.status === "cancelled" && before.calendarRetryAt !== after.calendarRetryAt;
  if (becameCancelled(before, after) || retryCancellation) {
    const res = await calendar("DELETE", BASE + "/" + eventIdFor(id));
    if (res.status >= 300 && res.status !== 404 && res.status !== 410) {
      logger.error("Agenda não apagou a reserva cancelada", { id, status: res.status, body: res.data });
      await event.data.after.ref.update({ calendarError: "Não foi possível cancelar na agenda (" + res.status + ")", calendarSyncStatus: "error" }).catch(() => {});
      if (res.status >= 500 || res.status === 429) throw new Error("Agenda indisponível (" + res.status + ")");
      return;
    }
    await event.data.after.ref.update({ calendarSyncStatus: "synced", calendarError: FieldValue.delete() });
    logger.info("Reserva cancelada removida da agenda", { id, source: after.source });
    return;
  }

  const retryRequested = after.source === "rh_manual" && before.calendarRetryAt !== after.calendarRetryAt;
  const manualChanged = after.source === "rh_manual" && reservationChanged(before, after);
  const siteTableChanged = after.source === "site" && before.tableNumber !== after.tableNumber;
  if ((after.source === "rh_manual" && (retryRequested || manualChanged)) || siteTableChanged) {
    const eventBody = reservationCalendarEvent(id, after);
    const { id: ignoredEventId, ...patchBody } = eventBody;
    let res = await calendar("PATCH", BASE + "/" + eventIdFor(id), patchBody);
    if (res.status === 404) res = await calendar("POST", BASE, eventBody);
    if (res.status >= 300 && res.status !== 409) {
      logger.error("Agenda não sincronizou reserva manual", { id, status: res.status, body: res.data });
      await event.data.after.ref.update({ calendarError: "Agenda respondeu " + res.status, calendarSyncStatus: "error" }).catch(() => {});
      if (res.status >= 500 || res.status === 429) throw new Error("Agenda indisponível (" + res.status + ")");
      return;
    }
    await event.data.after.ref.update({
      googleEventId: eventIdFor(id), googleCalendarId: CALENDAR_ID,
      calendarSyncedAt: FieldValue.serverTimestamp(), calendarSyncStatus: "synced",
      calendarError: FieldValue.delete()
    });
    logger.info("Reserva manual sincronizada na agenda", { id });
    return;
  }

  if (becameConfirmed(before, after)) {
    const res = await calendar("PATCH", BASE + "/" + eventIdFor(id), { summary: eventSummary(after) });
    if (res.status >= 300) logger.error("Agenda não marcou a reserva como confirmada", { id, status: res.status, body: res.data });
    else logger.info("Reserva confirmada na agenda", { id });
  }
});

export const lotacaoDaAgenda = onSchedule({ schedule: "every 15 minutes", timeZone: TIME_ZONE, timeoutSeconds: 120 }, async () => {
  const db = getFirestore();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: TIME_ZONE });
  const cfg = await db.doc("reservation_public/config").get();
  const daysAhead = Math.min(180, Math.max(1, Number(cfg.exists && cfg.data().daysAhead) || 60));
  const last = plusDays(today, daysAhead);
  const events = [];
  let pageToken = "";
  do {
    const params = new URLSearchParams({
      singleEvents: "true", maxResults: "2500", showDeleted: "false",
      timeMin: today + "T00:00:00-03:00", timeMax: plusDays(last, 1) + "T06:00:00-03:00"
    });
    if (pageToken) params.set("pageToken", pageToken);
    const res = await calendar("GET", BASE + "?" + params.toString());
    if (res.status !== 200) {
      logger.error("Agenda não listou as reservas", { status: res.status, body: res.data });
      return;
    }
    events.push(...(res.data.items || []));
    pageToken = res.data.nextPageToken || "";
  } while (pageToken);
  const counts = calendarCountsByDate(events, today, last);
  const snap = await db.collection("reservation_calendar_counts").where("date", ">=", today).get();
  const existing = {};
  snap.docs.forEach(d => { existing[d.id] = { people: Number(d.data().people) || 0, reservations: Number(d.data().reservations) || 0 }; });
  const changes = countChanges(counts, existing);
  if (changes.length) {
    const batch = db.batch();
    changes.forEach(c => batch.set(db.doc("reservation_calendar_counts/" + c.date), {
      date: c.date, people: c.people, reservations: c.reservations, updatedAt: FieldValue.serverTimestamp()
    }));
    await batch.commit();
  }
  logger.info("Lotação da agenda", { events: events.length, dates: Object.keys(counts).length, changed: changes.length });
});

// XP novo (tarefa aprovada, reconhecimento, horas, pontualidade) -> aviso no celular.
// Só para quem tocou em "Ativar avisos" (tokens em push_tokens/{colaborador}). Aparelho que não
// recebe mais é tirado da lista. Mensagem só com dados: o service worker do app (sw.js) mostra o aviso.
export const xpNoCelular = onDocumentCreated("gamificationEvents/{eventId}", async event => {
  const ev = event.data && event.data.data();
  if (!ev || !ev.employeeId) return;
  const db = getFirestore();
  const [tokSnap, profSnap] = await Promise.all([
    db.doc("push_tokens/" + ev.employeeId).get(),
    db.doc("gamificationProfiles/" + ev.employeeId).get(),
  ]);
  const tokens = tokSnap.exists ? (tokSnap.data().tokens || []).filter(t => typeof t === "string" && t) : [];
  if (!tokens.length) return;
  const notice = xpNotice(ev, profSnap.exists ? profSnap.data().totalXp : null);
  if (!notice) return;
  const res = await getMessaging().sendEachForMulticast({
    tokens,
    data: notice,
    webpush: { headers: { Urgency: "high", TTL: "86400" } },
  });
  const dead = [];
  res.responses.forEach((r, i) => { if (!r.success && DEAD_TOKEN_CODES.includes(r.error && r.error.code)) dead.push(tokens[i]); });
  if (dead.length) await tokSnap.ref.update({ tokens: FieldValue.arrayRemove(...dead) }).catch(() => {});
  logger.info("Aviso de XP", { employeeId: ev.employeeId, type: ev.eventType, sent: res.successCount, failed: res.failureCount, removed: dead.length });
});

// Academia: o celular manda as respostas; a nota, o XP e o R$ por aula saem daqui (gabarito só no servidor).
export const academiaCorrigir = onCall(async (request) => {
  try {
    return await corrigirAvaliacao(getFirestore(), FieldValue, { uid: request.auth?.uid, data: request.data });
  } catch (e) {
    if (e instanceof AcademyError) throw new HttpsError(e.code, e.message, e.details || null);
    logger.error("academiaCorrigir falhou", { message: e?.message });
    throw new HttpsError("internal", "Não foi possível corrigir agora.");
  }
});
