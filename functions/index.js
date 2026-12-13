// Funções do RH Città (plano Blaze). Hoje só uma coisa:
// reserva feita pela página pública (reservar.html) -> evento na agenda do Google adegacitta@gmail.com.
// A agenda precisa estar compartilhada com a conta de serviço da função ("Fazer alterações nos eventos").
// Passo a passo: docs/RESERVAS-AGENDA.md
import { setGlobalOptions } from "firebase-functions/v2";
import { onDocumentCreated, onDocumentUpdated } from "firebase-functions/v2/firestore";
import { defineString } from "firebase-functions/params";
import { logger } from "firebase-functions";
import { initializeApp } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { GoogleAuth } from "google-auth-library";
import { CALENDAR_ID, buildEvent, eventIdFor, isSiteReservation, becameCancelled } from "./agenda.mjs";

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

export const reservaNaAgenda = onDocumentCreated("reservations/{reservationId}", async event => {
  const data = event.data && event.data.data();
  const id = event.params.reservationId;
  if (!isSiteReservation(data)) return;
  const res = await calendar("POST", BASE, buildEvent(id, data));
  // 409 = já criado numa tentativa anterior (mesmo id): está tudo certo.
  if (res.status !== 200 && res.status !== 409) {
    logger.error("Agenda recusou a reserva", { id, status: res.status, body: res.data });
    await event.data.ref.update({ calendarError: "Agenda respondeu " + res.status }).catch(() => {});
    if (res.status >= 500 || res.status === 429) throw new Error("Agenda indisponível (" + res.status + ")");
    return;
  }
  await event.data.ref.update({
    googleEventId: eventIdFor(id), googleCalendarId: CALENDAR_ID,
    calendarSyncedAt: FieldValue.serverTimestamp(), calendarError: FieldValue.delete()
  });
  logger.info("Reserva na agenda", { id, date: data.date, time: data.time, people: data.people });
});

export const reservaCanceladaNaAgenda = onDocumentUpdated("reservations/{reservationId}", async event => {
  const before = event.data.before.data();
  const after = event.data.after.data();
  if (!becameCancelled(before, after)) return;
  const id = event.params.reservationId;
  const res = await calendar("DELETE", BASE + "/" + eventIdFor(id));
  // 404/410 = não existe ou já apagado.
  if (res.status >= 300 && res.status !== 404 && res.status !== 410) {
    logger.error("Agenda não apagou a reserva cancelada", { id, status: res.status, body: res.data });
    if (res.status >= 500 || res.status === 429) throw new Error("Agenda indisponível (" + res.status + ")");
    return;
  }
  logger.info("Reserva cancelada removida da agenda", { id });
});
