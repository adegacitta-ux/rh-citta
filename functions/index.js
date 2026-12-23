// Funções do RH Città (plano Blaze):
// 1) reservas do site e reservas manuais do RH -> evento na agenda do Google adegacitta@gmail.com;
// 1b) a cada 15 min, soma as reservas digitadas direto na agenda (lotação do site conta site + agenda);
// 1c) pedido novo do site -> aviso no celular da gestão (novaReservaNoCelular) e e-mail (novaReservaPorEmail);
// 2) XP novo -> aviso no celular do colaborador que ligou os avisos (xpNoCelular);
// 2b) escala nova -> aviso no celular do colaborador que ligou os avisos (escalaNoCelular);
// 2c) todo dia ao meio-dia -> lembrete a quem está escalado para amanhã e não respondeu (lembreteEscalaVespera);
// 2d) escala ou indisponibilidade mudou -> agenda "RH Città — Freelancers" (e conferência de hora em hora);
// 2e) terça às 15h -> lembrete a quem começou um curso da Academia e parou há 7 dias (lembreteAcademiaSemanal);
// 2f) site cittaboteco.com.br pergunta os dias sem expediente (diasFechados, público, só leitura);
// 3) Academia: corrige a avaliação no servidor e credita XP e R$ por aula (academiaCorrigir);
// 3b) Academia: batalha do chefão da semana, só jogo, sem XP nem R$ (chefaoBatalha);
// 3c) Treino vencido: tarefas e aulas valem 20% mais XP por 48 h (xpTurbinado).
// A agenda precisa estar compartilhada com a conta de serviço da função ("Fazer alterações nos eventos").
// Passo a passo: docs/RESERVAS-AGENDA.md
import { setGlobalOptions } from "firebase-functions/v2";
import { onDocumentCreated, onDocumentUpdated, onDocumentWritten } from "firebase-functions/v2/firestore";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { onCall, onRequest, HttpsError } from "firebase-functions/v2/https";
import { defineSecret, defineString } from "firebase-functions/params";
import { logger } from "firebase-functions";
import { initializeApp } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { GoogleAuth } from "google-auth-library";
import { CALENDAR_ID, eventIdFor, eventSummary, isCalendarManagedReservation, reservationCalendarEvent, reservationChanged, syncRetryRequested, becameCancelled, becameConfirmed,
  calendarCountsByDate, addRhManualReservations, countChanges, plusDays, TIME_ZONE, buildDailyReservationsEvent, dailyReservationsEventId, pickDailyReservationsEvent,
  importedReservationFields, isImportableEvent, vanishedImportedIds } from "./agenda.mjs";
import { xpNotice, DEAD_TOKEN_CODES } from "./xp-aviso.mjs";
import { enviarReservaEmail } from "./reserva-email.mjs";
import { escalaNotice, recentNewShifts } from "./escala-aviso.mjs";
import { enviarLembretes } from "./escala-lembrete.mjs";
import { enviarLembretesAcademia } from "./academia-lembrete.mjs";
import { createAgendaSync, shiftDates, availabilityDates, closedDatesChanged, upcomingClosedDates, CLOSED_DOC } from "./escala-agenda.mjs";
import { corrigirAvaliacao, AcademyError } from "./academia-servidor.mjs";
import { aplicarXpTurbinado } from "./xp-turbinado.mjs";
import { batalhaChefao } from "./chefao-servidor.mjs";
import { updateReservationDescription } from "./reservas-diarias.mjs";
// Cópia local: o deploy envia só a pasta functions/ (um import de "../" quebraria todas as funções).
import { reservationStaffItems } from "./reservas-parse.mjs";

// Região = mesma do banco Firestore (o script de publicação descobre e grava em .env).
const REGION = defineString("RESERVAS_REGIAO", { default: "southamerica-east1" });
// Poucas instâncias e pouca memória: custo perto de zero.
setGlobalOptions({ region: REGION, memory: "256MiB", maxInstances: 2, timeoutSeconds: 30 });

initializeApp();
const auth = new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/calendar.events"] });
const BASE = "https://www.googleapis.com/calendar/v3/calendars/" + encodeURIComponent(CALENDAR_ID) + "/events";

async function calendar(method, url, data, headers = {}) {
  const client = await auth.getClient();
  return client.request({ method, url, data, headers, validateStatus: () => true });
}

// Localiza o evento diário "RESERVAS" (o que a equipe criou ou o que a função criou).
// Aceita "RESERVA" ou "RESERVAS" (21/12/2026: o da equipe estava "Reserva" e a função criou outro).
// Lê todas as páginas: a agenda pode devolver página incompleta com nextPageToken.
async function findDailyReservationsEvent(date) {
  const items = [];
  let pageToken = "";
  do {
    const params = new URLSearchParams({
      singleEvents: "true", maxResults: "2500", showDeleted: "false",
      timeMin: date + "T00:00:00-03:00", timeMax: plusDays(date, 1) + "T00:00:00-03:00"
    });
    if (pageToken) params.set("pageToken", pageToken);
    const res = await calendar("GET", BASE + "?" + params.toString());
    if (res.status !== 200) throw new Error("Não foi possível consultar a agenda (" + res.status + ")");
    items.push(...(res.data.items || []));
    pageToken = res.data.nextPageToken || "";
  } while (pageToken);
  return pickDailyReservationsEvent(items, date);
}

function privateReservationLines(calendarEvent) {
  const raw = calendarEvent.extendedProperties?.private?.rhCittaReservationLines;
  try { return raw ? JSON.parse(raw) : {}; } catch { return {}; }
}

// Cria o evento diário RESERVAS (dia inteiro) quando ainda não existe. Só esse evento, nunca um por reserva.
async function createDailyReservationsEvent(date) {
  const created = await calendar("POST", BASE, buildDailyReservationsEvent(date));
  if (created.status === 200) {
    logger.info("Evento RESERVAS criado", { date });
    return created.data;
  }
  if (created.status !== 409) throw new Error("Não foi possível criar o evento RESERVAS de " + date + " (" + created.status + ")");
  // 409: outra reserva do mesmo dia criou agora, ou o evento foi apagado na agenda antes.
  const id = dailyReservationsEventId(date);
  const existing = await calendar("GET", BASE + "/" + id);
  if (existing.status === 200 && existing.data.status === "cancelled") {
    const restored = await calendar("PATCH", BASE + "/" + id, { status: "confirmed", summary: "RESERVAS" });
    if (restored.status >= 300) throw new Error("Não foi possível recriar o evento RESERVAS de " + date + " (" + restored.status + ")");
    return restored.data;
  }
  return existing.status === 200 ? existing.data : null;
}

async function changeDailyReservation(id, date, data, remove = false) {
  if (!date) throw new Error("Reserva sem data válida para sincronização.");
  // ETag evita que duas reservas salvas quase juntas sobrescrevam a linha uma da outra.
  for (let attempt = 0; attempt < 4; attempt++) {
    let dailyEvent = await findDailyReservationsEvent(date);
    if (!dailyEvent && remove) return null; // nada para remover
    if (!dailyEvent) dailyEvent = await createDailyReservationsEvent(date);
    if (!dailyEvent) continue;
    const currentLines = privateReservationLines(dailyEvent);
    const result = updateReservationDescription(dailyEvent.description || "", currentLines, id, data, remove);
    const patch = {
      description: result.description,
      extendedProperties: {
        private: {
          ...(dailyEvent.extendedProperties?.private || {}),
          rhCittaReservationLines: JSON.stringify(result.lines)
        }
      }
    };
    const headers = dailyEvent.etag ? { "If-Match": dailyEvent.etag } : {};
    const updated = await calendar("PATCH", BASE + "/" + dailyEvent.id, patch, headers);
    if (updated.status === 412) continue;
    if (updated.status >= 300) throw new Error("Não foi possível atualizar a descrição de RESERVAS (" + updated.status + ")");
    return dailyEvent.id;
  }
  throw new Error("O evento RESERVAS está recebendo alterações simultâneas. Tente sincronizar novamente.");
}

async function syncReservation(id, before, after) {
  if (before?.date && before.date !== after.date) {
    await changeDailyReservation(id, before.date, before, true);
  }
  if (after.status === "cancelled") {
    await changeDailyReservation(id, after.date || before?.date, after, true);
    return null;
  }
  return changeDailyReservation(id, after.date, after, false);
}

async function markReservationSynced(ref, eventId) {
  await ref.update({
    googleEventId: eventId, googleCalendarId: CALENDAR_ID,
    calendarSyncedAt: FieldValue.serverTimestamp(), calendarSyncStatus: "synced",
    calendarError: FieldValue.delete()
  });
}


// Projeção mínima das reservas para a equipe: sem WhatsApp, observações ou dados administrativos.
async function refreshStaffReservations(date) {
  if (typeof date !== "string" || date.length !== 10 || date[4] !== "-" || date[7] !== "-") return;
  const db = getFirestore();
  const snap = await db.collection("reservations").where("date", "==", date).get();
  const items = snap.docs.map(item => ({ id: item.id, ...item.data() }))
    .filter(item => !item.onlyRhLines && item.status !== "cancelled" && item.status !== "released" && item.status !== "rejected" && (item.source !== "site" || item.status === "confirmed"))
    .flatMap(reservationStaffItems)
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const ref = db.doc("staff_reservations/" + date);
  if (!items.length) { await ref.delete(); return; }
  await ref.set({ date, items, updatedAt: FieldValue.serverTimestamp() });
}

export const reservasEquipeAtualizadas = onDocumentWritten({ document: "reservations/{reservationId}", retry: true }, async event => {
  const before = event.data?.before?.data();
  const after = event.data?.after?.data();
  const dates = [...new Set([before?.date, after?.date].filter(Boolean))];
  await Promise.all(dates.map(refreshStaffReservations));
});

export const reservaNaAgenda = onDocumentCreated({ document: "reservations/{reservationId}", retry: true }, async event => {
  const data = event.data && event.data.data();
  const id = event.params.reservationId;
  if (!isCalendarManagedReservation(data)) return;
  try {
    const dailyEventId = await syncReservation(id, null, data);
    await markReservationSynced(event.data.ref, dailyEventId);
    logger.info("Reserva adicionada à descrição de RESERVAS", { id, date: data.date, people: data.people });
  } catch (error) {
    logger.error("Não foi possível sincronizar reserva na descrição de RESERVAS", { id, message: error.message });
    await event.data.ref.update({ calendarError: error.message, calendarSyncStatus: "error" }).catch(() => {});
    throw error;
  }
});

// Atualiza somente a linha correspondente dentro do evento diário já existente.
export const reservaCanceladaNaAgenda = onDocumentUpdated({ document: "reservations/{reservationId}", retry: true }, async event => {
  const before = event.data.before.data();
  const after = event.data.after.data();
  const id = event.params.reservationId;
  if (!isCalendarManagedReservation(after)) return;

  const retryRequested = syncRetryRequested(before, after);
  const changed = reservationChanged(before, after);
  if (!retryRequested && !changed) return;

  try {
    const dailyEventId = await syncReservation(id, before, after);
    await markReservationSynced(event.data.after.ref, dailyEventId || after.googleEventId || before.googleEventId || null);
    logger.info(after.status === "cancelled" ? "Reserva removida da descrição de RESERVAS" : "Reserva atualizada na descrição de RESERVAS", { id, date: after.date });
  } catch (error) {
    logger.error("Não foi possível atualizar a descrição de RESERVAS", { id, message: error.message });
    await event.data.after.ref.update({ calendarError: error.message, calendarSyncStatus: "error" }).catch(() => {});
    throw error;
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
  // Manuais do RH: lidas do Firestore (na agenda são linhas do RESERVAS, descontadas acima).
  const manualSnap = await db.collection("reservations").where("date", ">=", today).where("date", "<=", last).get();
  const counts = addRhManualReservations(calendarCountsByDate(events, today, last), manualSnap.docs.map(d => d.data()), today, last);

  // Importar automático: o mesmo que o botão Importar da tela Reservas, só quando o evento mudou.
  const existingById = new Map(manualSnap.docs.map(d => [d.id, d.data()]));
  const importWrites = [];
  for (const ev of events) {
    if (!isImportableEvent(ev)) continue;
    let previous = existingById.get(ev.id);
    if (!previous) {
      const snapOne = await db.doc("reservations/" + ev.id).get(); // pode estar com data fora da janela
      previous = snapOne.exists ? snapOne.data() : null;
    }
    if (previous && previous.source != null) continue; // nunca sobrescreve reserva do site/manual
    const fields = importedReservationFields(ev, previous);
    if (!fields || fields.date < today || fields.date > last) continue;
    importWrites.push({ id: ev.id, data: { ...fields, updatedAt: FieldValue.serverTimestamp(), ...(previous ? {} : { createdAt: FieldValue.serverTimestamp() }) } });
  }
  const vanished = vanishedImportedIds(manualSnap.docs.map(d => ({ id: d.id, ...d.data() })), events);
  const ops = [
    ...importWrites.map(w => batch => batch.set(db.doc("reservations/" + w.id), w.data, { merge: true })),
    ...vanished.map(id => batch => batch.update(db.doc("reservations/" + id), { status: "cancelled", updatedAt: FieldValue.serverTimestamp() }))
  ];
  for (let i = 0; i < ops.length; i += 400) {
    const batch = db.batch();
    ops.slice(i, i + 400).forEach(op => op(batch));
    await batch.commit();
  }
  if (importWrites.length || vanished.length) logger.info("Importar automático", { atualizadas: importWrites.length, removidas: vanished.length });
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

// Notifica os administradores quando chega uma nova solicitação pelo site.
export const novaReservaNoCelular = onDocumentCreated("reservations/{reservationId}", async event => {
  const reservation = event.data?.data();
  if (!reservation || reservation.source !== "site" || reservation.status !== "pending") return;
  const snap = await getFirestore().collection("admin_push_tokens").get();
  const parts = String(reservation.date || "").split("-");
  const dateLabel = parts.length === 3 ? parts[2] + "/" + parts[1] + "/" + parts[0] : "Data a confirmar";
  const data = {
    title: "🍷 Nova reserva recebida",
    body: String(reservation.name || "Cliente").slice(0, 60) + " · " + String(reservation.people || 0) + " pessoa(s) · " + dateLabel + (reservation.time ? " às " + reservation.time : ""),
    tag: "rh-citta-nova-reserva",
    url: "./"
  };
  let sent = 0, failed = 0, removed = 0;
  for (const tokenDoc of snap.docs) {
    const tokens = (tokenDoc.data().tokens || []).filter(token => typeof token === "string" && token);
    if (!tokens.length) continue;
    const result = await getMessaging().sendEachForMulticast({ tokens, data, webpush: { headers: { Urgency: "high", TTL: "86400" } } });
    sent += result.successCount; failed += result.failureCount;
    const dead = result.responses.reduce((list, response, index) => {
      if (!response.success && DEAD_TOKEN_CODES.includes(response.error?.code)) list.push(tokens[index]);
      return list;
    }, []);
    if (dead.length) {
      await tokenDoc.ref.update({ tokens: FieldValue.arrayRemove(...dead) }).catch(() => {});
      removed += dead.length;
    }
  }
  logger.info("Aviso de nova reserva", { reservationId: event.params.reservationId, sent, failed, removed });
});

// Pedido novo do site -> e-mail à gestão, como reserva do aviso no celular. Função separada: falha no
// e-mail não atrapalha o aviso nem a agenda. Sai da conta CALENDAR_ID com senha de app (Secret Manager).
const EMAIL_PARA = defineSecret("RESERVA_EMAIL_PARA");
const EMAIL_SENHA = defineSecret("RESERVA_EMAIL_SENHA");
export const novaReservaPorEmail = onDocumentCreated({ document: "reservations/{reservationId}", secrets: [EMAIL_PARA, EMAIL_SENHA], retry: true, timeoutSeconds: 60 }, async event => {
  const reservationId = event.params.reservationId;
  try {
    const result = await enviarReservaEmail({
      reservation: event.data?.data(), from: CALENDAR_ID, to: EMAIL_PARA.value(), password: EMAIL_SENHA.value(),
      createdAt: Date.parse(event.time), now: Date.now(),
      criarTransporte: async options => (await import("nodemailer")).default.createTransport(options),
    });
    if (result.status === "senha-recusada") logger.error("E-mail de reserva: o Google recusou a senha de app", { reservationId });
    else if (result.status !== "ignorada") logger.info("E-mail de reserva", { reservationId, ...result });
  } catch (error) {
    logger.error("E-mail de reserva falhou, vai tentar de novo", { reservationId, code: error?.code });
    throw error;
  }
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

// Venceu um treino nas últimas 48 h? A tarefa ou a aula ganha 20% a mais de XP, em um evento próprio.
export const xpTurbinado = onDocumentCreated({ document: "gamificationEvents/{eventId}", retry: true }, async event => {
  const r = await aplicarXpTurbinado(getFirestore(), FieldValue, { eventId: event.params.eventId, event: event.data?.data() });
  if (r.status === "somado") logger.info("XP turbinado", { eventId: event.params.eventId, points: r.points });
});

// Escala nova -> aviso no celular de quem foi escalado (mesmos aparelhos dos avisos de XP).
// Junta as escalas criadas nos últimos minutos: montar o mês inteiro vira um aviso só.
// Escala de dia que já passou, cancelada ou de quem não ligou os avisos: nada é enviado.
export const escalaNoCelular = onDocumentCreated("shifts/{shiftId}", async event => {
  const shift = event.data && event.data.data();
  if (!shift || !shift.uid) return;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: TIME_ZONE });
  if (!escalaNotice(shift, [shift], today)) return;
  const db = getFirestore();
  const tokSnap = await db.doc("push_tokens/" + shift.uid).get();
  const tokens = tokSnap.exists ? (tokSnap.data().tokens || []).filter(t => typeof t === "string" && t) : [];
  if (!tokens.length) return;
  let recent = [shift];
  try {
    const mine = await db.collection("shifts").where("uid", "==", shift.uid).get();
    const found = recentNewShifts(mine.docs.map(d => d.data()), { today, now: Date.now() });
    if (found.length) recent = found;
  } catch (e) { logger.warn("escalaNoCelular: sem lista de escalas, aviso só desta", { message: e?.message }); }
  const notice = escalaNotice(shift, recent, today);
  if (!notice) return;
  const res = await getMessaging().sendEachForMulticast({ tokens, data: notice, webpush: { headers: { Urgency: "high", TTL: "86400" } } });
  const dead = [];
  res.responses.forEach((r, i) => { if (!r.success && DEAD_TOKEN_CODES.includes(r.error && r.error.code)) dead.push(tokens[i]); });
  if (dead.length) await tokSnap.ref.update({ tokens: FieldValue.arrayRemove(...dead) }).catch(() => {});
  logger.info("Aviso de escala", { shiftId: event.params.shiftId, count: recent.length, sent: res.successCount, failed: res.failureCount, removed: dead.length });
});

// Véspera, ao meio-dia: lembra quem está escalado(a) para amanhã e ainda não tocou em Vou nem Não vou.
export const lembreteEscalaVespera = onSchedule({ schedule: "0 12 * * *", timeZone: TIME_ZONE, timeoutSeconds: 120 }, async () => {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: TIME_ZONE });
  const date = plusDays(today, 1);
  const total = await enviarLembretes({
    db: getFirestore(), messaging: getMessaging(), date, arrayRemove: FieldValue.arrayRemove,
    onError: (employeeId, error) => logger.error("Lembrete da véspera falhou", { employeeId, message: error?.message }),
  });
  logger.info("Lembrete da véspera", { date, ...total });
});

// Terça às 15h: convida quem começou um curso da Academia e está há 7 dias sem mexer.
export const lembreteAcademiaSemanal = onSchedule({ schedule: "0 15 * * 2", timeZone: TIME_ZONE, timeoutSeconds: 120 }, async () => {
  const total = await enviarLembretesAcademia({
    db: getFirestore(), messaging: getMessaging(), arrayRemove: FieldValue.arrayRemove,
    onError: (employeeId, error) => logger.error("Lembrete da Academia falhou", { employeeId, message: error?.message }),
  });
  logger.info("Lembrete da Academia", total);
});

// ---- Escalas e indisponibilidades -> agenda "RH Città — Freelancers" (docs/AGENDA-FREELANCERS.md) ----
const todaySP = () => new Date().toLocaleDateString("en-CA", { timeZone: TIME_ZONE });
async function copiarEscala(origem, work) {
  try {
    const result = await work(createAgendaSync({ db: getFirestore(), calendar, FieldValue }));
    if (result) logger.info("Agenda de freelancers", { origem, ...result });
  } catch (error) {
    logger.error("Agenda de freelancers não atualizada", { origem, message: error?.message });
    if (!error?.noAccess) throw error; // sem acesso à agenda: repetir não adianta, a conferência tenta de novo
  }
}
export const escalaNaAgenda = onDocumentWritten({ document: "shifts/{shiftId}", retry: true }, event =>
  copiarEscala("escala", sync => sync.syncDates(shiftDates(event.data?.before?.data(), event.data?.after?.data()), todaySP())));

export const indisponibilidadeNaAgenda = onDocumentWritten({ document: "availability/{availabilityId}", retry: true }, event =>
  copiarEscala("indisponibilidade", sync => sync.syncDates(availabilityDates(event.data?.before?.data(), event.data?.after?.data()), todaySP())));

// Dia marcado (ou desmarcado) como sem expediente em Reservas.
export const diaFechadoNaAgenda = onDocumentWritten({ document: "reservation_public/config", retry: true }, event =>
  copiarEscala("dia sem expediente", sync => sync.syncDates(closedDatesChanged(event.data?.before?.data(), event.data?.after?.data()), todaySP())));

// Botão "Sincronizar agora" da tela Escala: grava requestedAt e a função confere tudo.
export const sincronizarAgendaFreelancers = onDocumentWritten({ document: "app_settings/agenda_freelancers", timeoutSeconds: 300 }, async event => {
  const before = event.data?.before?.data()?.requestedAt, after = event.data?.after?.data()?.requestedAt;
  if (!after || before?.toMillis?.() === after.toMillis?.()) return;
  await copiarEscala("botão", sync => sync.syncAll(todaySP()));
});

export const conferirAgendaFreelancers = onSchedule({ schedule: "every 60 minutes", timeZone: TIME_ZONE, timeoutSeconds: 300 }, () =>
  copiarEscala("conferência", sync => sync.syncAll(todaySP())));

// O site cittaboteco.com.br mostra os dias sem expediente. Ele não tem App Check, e o Firestore passa a
// exigir o token; por isso lê daqui, e não direto do banco. Devolve só data e motivo, que já são públicos.
// invoker "public": endereço aberto, sem login. O cache de 5 min poupa leituras.
export const diasFechados = onRequest({ cors: true, invoker: "public" }, async (req, res) => {
  if (req.method !== "GET") { res.set("Allow", "GET").status(405).json({ error: "method" }); return; }
  try {
    const config = await getFirestore().doc(CLOSED_DOC).get();
    res.set("Cache-Control", "public, max-age=300").json({ closedDates: upcomingClosedDates(config.data(), todaySP()) });
  } catch (e) {
    logger.error("diasFechados falhou", { message: e?.message });
    res.set("Cache-Control", "no-store").status(500).json({ error: "internal" });
  }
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

// Aviso da dupla no celular do colega (convite, aceite, sua vez, golpe). Falhou? O jogo segue: tudo aparece na Academia.
async function avisarDupla(employeeId, { title, body }) {
  try {
    const snap = await getFirestore().doc("push_tokens/" + employeeId).get();
    const tokens = snap.exists ? (snap.data().tokens || []).filter(t => typeof t === "string" && t) : [];
    if (!tokens.length) return;
    const res = await getMessaging().sendEachForMulticast({ tokens, data: { title, body, tag: "rh-citta-dupla", url: "./" }, webpush: { headers: { Urgency: "high", TTL: "86400" } } });
    const dead = tokens.filter((t, i) => !res.responses[i].success && DEAD_TOKEN_CODES.includes(res.responses[i].error?.code));
    if (dead.length) await snap.ref.update({ tokens: FieldValue.arrayRemove(...dead) });
  } catch (e) { logger.warn("Aviso da dupla não saiu", { message: e?.message }); }
}

// Academia: chefão da semana. Sorteia as perguntas, confere cada resposta e desce a vida do chefão da equipe.
export const chefaoBatalha = onCall(async (request) => {
  try {
    return await batalhaChefao(getFirestore(), FieldValue, { uid: request.auth?.uid, data: request.data, notify: avisarDupla });
  } catch (e) {
    if (e instanceof AcademyError) throw new HttpsError(e.code, e.message, e.details || null);
    logger.error("chefaoBatalha falhou", { message: e?.message });
    throw new HttpsError("internal", "Não foi possível lutar agora.");
  }
});
