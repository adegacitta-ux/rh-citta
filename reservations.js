import { auth, db } from "./firebase.js";
import { parseReservationGuests, manualDescription, manualPeople, onlyRhLines, mergeManualDescription, withoutTotalLine, removeManualGuestLine } from "./reservas-parse.mjs?v=20261223-duplicadas2";
import { parsePeopleCount, adjustedSiteReservationCount } from "./reservas-edicao.mjs?v=20261216-edicao1";
import {
  normalizeConfig, DEFAULT_FAQ, WEEKDAYS, PUBLIC_RESERVATION_URL, autoReplyText,
  formatPhoneBR, whatsappLink, confirmationLink, holdAnswer, formatDateBR, reminderLink, phoneInText,
  ARRIVAL_WINDOW, ARRIVAL_WINDOW_SHORT, rejectionMessage, cancellationMessage, alternativeMessage, messageLink,
  CLOSED_REASON_MAX, isClosedDate, closedDateLabel
} from "./reservas-publico.mjs?v=20261222-semexpediente1";
import {
  collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, deleteField, serverTimestamp, query, where, runTransaction, onSnapshot
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

import { buildOperationMonth, staffNeeded, dayTeamSummary, dayUnavailable, staffingPickerRows, scaleNeedNote } from "./operacao-mes.mjs?v=20261223-avisosalvo1";
import { agendaGuests, reservationUnits, customerKey, phoneForName, attendanceOf, canMarkAttendance, askedBeforeNotice, contactFromText } from "./clientes.mjs?v=20261223-avisosalvo1";
import { openCustomers, bindCustomerAutofill, forgetCustomers, loadCustomers } from "./clientes.js?v=20261223-avisosalvo1";
import { enableAdminPush, disableAdminPush, adminPushEnabled } from "./admin-push.js?v=20261222-convite1";

const RESERVATION_CALENDAR_ID = "adegacitta@gmail.com";
const RESERVATION_CLIENT_ID = "530429354017-osvrb5jbl0dv69bmvus4q6eheeodj9c9.apps.googleusercontent.com";
const RESERVATION_SCOPE = "https://www.googleapis.com/auth/calendar.events";
const RESERVATION_CONSENT_KEY = "rhCittaReservationsCalendarEditConsent";
let reservationToken = null;
let reservationTokenClient = null;
let currentDate = "";
let currentReservations = [];
let daySettings = { walkIns: 0 };
// Escala do dia aberto: { shifts, employees, unavailable }. null = não carregou (a tela segue só com a previsão).
let dayScale = null;
let publicConfig = normalizeConfig(null);
let dayCount = 0;
let dayCalendarCount = 0;
let pendingSite = [];
let releaseRefreshTimer = null;
let monthlyReservations = [];
let monthlySettings = [];
let monthlyShifts = [];
let monthlyEmployeeNames = {}, monthlyEmployeeRoles = {};
let monthlyUnavailable = [];
let selectedOperationDay = "";
let closedFormDate = ""; // dia com o quadro "Marcar sem expediente" aberto
let currentMonth = "";
let reservationRowClickHandler = null;
let pendingSiteUnsubscribe = null;
let pendingSiteInitialized = false;


const STAFFING = [
  { key: "waiters", label: "Garçons", healthy: 20, attention: 25 },
  { key: "bar", label: "Bar", healthy: 30, attention: 40 },
  { key: "kitchen", label: "Cozinha", healthy: 30, attention: 40 },
  { key: "fryer", label: "Fritadeira", healthy: 25, attention: 35 }
];

function escapeHtml(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}
function todayInSaoPaulo() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date());
}
function monthStart(month) { return month + "-01"; }
function nextMonth(month) {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number, 1)).toISOString().slice(0, 7);
}
function monthLabel(month) {
  return new Date(month + "-15T12:00:00").toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
}
function nextDate(date) {
  const parts = date.split("-").map(Number);
  return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + 1)).toISOString().slice(0, 10);
}
function dateLabel(date) {
  if (!date) return "—";
  return new Date(date + "T12:00:00").toLocaleDateString("pt-BR", {
    weekday: "long", day: "2-digit", month: "long", year: "numeric"
  });
}
function eventDate(event) {
  if (event.start && event.start.date) return event.start.date;
  if (event.start && event.start.dateTime) {
    return new Date(event.start.dateTime).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  }
  return "";
}
function eventBelongsToDate(event, date) {
  if (event.start && event.start.date) {
    const start = event.start.date;
    const end = event.end && event.end.date ? event.end.date : start;
    return start <= date && date < end;
  }
  return eventDate(event) === date;
}
function reservationText(event) {
  return ((event.summary || "") + "\n" + (event.description || "")).toLocaleLowerCase("pt-BR");
}
// Eventos criados pela função a partir de uma reserva do site já estão no RH (não importar de novo).
function isSiteEvent(event) {
  return Boolean(event && event.extendedProperties && event.extendedProperties.private && event.extendedProperties.private.rhCittaReservationId);
}
function isReservationEvent(event) {
  return /reserva/i.test(reservationText(event)) && !isSiteEvent(event);
}
function setStatus(message, isError) {
  const el = document.getElementById("reservationSyncStatus");
  if (!el) return;
  el.textContent = message;
  el.classList.toggle("error", Boolean(isError));
}
function requestReservationToken() {
  return new Promise((resolve, reject) => {
    if (!window.google || !window.google.accounts || !window.google.accounts.oauth2) {
      reject(new Error("A autenticação do Google não carregou. Atualize a página e tente novamente."));
      return;
    }
    if (!reservationTokenClient) {
      reservationTokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: RESERVATION_CLIENT_ID,
        scope: RESERVATION_SCOPE,
        callback: response => {
          if (response.error) {
            reservationToken = null;
            reject(new Error(response.error_description || response.error));
            return;
          }
          reservationToken = response.access_token;
          try { localStorage.setItem(RESERVATION_CONSENT_KEY, "granted"); } catch (error) {}
          resolve(reservationToken);
        },
        error_callback: error => reject(new Error(error.message || "Não foi possível abrir a autorização do Google."))
      });
    }
    let authorized = false;
    try { authorized = localStorage.getItem(RESERVATION_CONSENT_KEY) === "granted"; } catch (error) {}
    reservationTokenClient.requestAccessToken({ prompt: authorized ? "" : "consent" });
  });
}
async function calendarGet(path) {
  if (!reservationToken) throw new Error("Conecte a agenda de reservas antes de importar.");
  const response = await fetch("https://www.googleapis.com/calendar/v3" + path, {
    headers: { Authorization: "Bearer " + reservationToken }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) reservationToken = null;
    throw new Error(data.error && data.error.message ? data.error.message : "Erro ao consultar o Google Calendar (" + response.status + ").");
  }
  return data;
}
async function calendarPatch(path, body, extraHeaders = {}) {
  if (!reservationToken) throw new Error("Conecte a agenda de reservas antes de salvar.");
  const response = await fetch("https://www.googleapis.com/calendar/v3" + path, {
    method: "PATCH",
    headers: { Authorization: "Bearer " + reservationToken, "Content-Type": "application/json", ...extraHeaders },
    body: JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) reservationToken = null;
    if (response.status === 412) throw new Error("O evento RESERVAS mudou enquanto você editava. Toque em Importar e tente de novo.");
    throw new Error(data.error && data.error.message ? data.error.message : "Erro ao atualizar o Google Calendar (" + response.status + ").");
  }
  return data;
}
// Reservas do site e manuais do RH: quem escreve na agenda é a Cloud Function (só a linha da reserva).
// O navegador nunca grava no evento diário RESERVAS em nome delas.
function isFunctionSynced(reservation) {
  return Boolean(reservation) && (reservation.source === "site" || reservation.source === "rh_manual");
}
function reservationEventPath(reservation) {
  return "/calendars/" + encodeURIComponent(reservation.googleCalendarId || RESERVATION_CALENDAR_ID) + "/events/" + encodeURIComponent(reservation.googleEventId);
}
// Relê o evento, troca só a parte digitada pela equipe e mantém as linhas escritas pelo RH.
// If-Match: se alguém mudou o evento nesse meio tempo, a agenda recusa em vez de sobrescrever.
async function patchManualPart(reservation, buildManualText) {
  if (!reservationToken) await requestReservationToken();
  const path = reservationEventPath(reservation);
  const fresh = await calendarGet(path);
  const manualText = buildManualText(withoutTotalLine(manualDescription(fresh)));
  const description = mergeManualDescription(manualText, fresh);
  const updated = await calendarPatch(path, { description }, fresh.etag ? { "If-Match": fresh.etag } : {});
  return { fresh, manualText, updated };
}
async function updateGoogleReservationPeople(reservation, value) {
  if (!reservation.googleEventId || isFunctionSynced(reservation)) return;
  await patchManualPart(reservation, clean => (clean ? clean + "\n\n" : "") + "Total RH: " + value + " pessoas");
}
async function deleteGoogleReservationEvent(reservation) {
  if (!reservation.googleEventId) return;
  if (!reservationToken) await requestReservationToken();
  const path = "/calendars/" + encodeURIComponent(reservation.googleCalendarId || RESERVATION_CALENDAR_ID) + "/events/" + encodeURIComponent(reservation.googleEventId);
  const response = await fetch("https://www.googleapis.com/calendar/v3" + path, {
    method: "DELETE",
    headers: { Authorization: "Bearer " + reservationToken }
  });
  if (!response.ok && response.status !== 404 && response.status !== 410) {
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) reservationToken = null;
    throw new Error(data.error && data.error.message ? data.error.message : "Não foi possível excluir o evento do Google Calendar (" + response.status + ").");
  }
}
async function listReservationsForDate(date) {
  const timeMin = encodeURIComponent(date + "T00:00:00-03:00");
  const timeMax = encodeURIComponent(nextDate(date) + "T00:00:00-03:00");
  let pageToken = "";
  const events = [];
  do {
    let path = "/calendars/" + encodeURIComponent(RESERVATION_CALENDAR_ID) +
      "/events?maxResults=2500&showDeleted=true&singleEvents=true&timeMin=" + timeMin + "&timeMax=" + timeMax;
    if (pageToken) path += "&pageToken=" + encodeURIComponent(pageToken);
    const result = await calendarGet(path);
    events.push(...(result.items || []));
    pageToken = result.nextPageToken || "";
  } while (pageToken);
  return events.filter(event => eventBelongsToDate(event, date) && isReservationEvent(event));
}
async function loadDayScale(date) {
  const byDate = name => getDocs(query(collection(db, name), where("date", "==", date)));
  const rows = snap => snap.docs.map(item => ({ id: item.id, ...item.data() }));
  try {
    const [shifts, employees, unavailable] = await Promise.all([
      byDate("shifts"), getDocs(collection(db, "employees")), byDate("availability").catch(() => null)
    ]);
    return { shifts: rows(shifts), employees: rows(employees), unavailable: unavailable ? rows(unavailable) : [] };
  } catch (error) {
    console.warn("RH Città — escala do dia:", error?.code || error);
    return null;
  }
}
async function loadSavedData() {
  const date = currentDate;
  const [reservationSnap, settingsSnap, countSnap, calendarSnap, scale] = await Promise.all([
    getDocs(query(collection(db, "reservations"), where("date", "==", date))),
    getDoc(doc(db, "reservation_day_settings", date)),
    getDoc(doc(db, "reservation_counts", date)),
    getDoc(doc(db, "reservation_calendar_counts", date)).catch(() => null),
    loadDayScale(date)
  ]);
  if (date !== currentDate) return; // trocou de dia enquanto carregava: vale a carga mais nova
  dayScale = scale;
  dayCount = countSnap.exists() ? Number(countSnap.data().people) || 0 : 0;
  dayCalendarCount = calendarSnap && calendarSnap.exists() ? Number(calendarSnap.data().people) || 0 : 0;
  currentReservations = reservationSnap.docs.map(item => ({ id: item.id, ...item.data() }))
    .filter(item => !item.onlyRhLines && (item.status !== "cancelled" || (item.source === "rh_manual" && item.calendarSyncStatus !== "synced")))
    .sort((a, b) => (a.name || "").localeCompare(b.name || "", "pt-BR"));
  daySettings = settingsSnap.exists() ? settingsSnap.data() : { walkIns: 0 };
  if (!Number.isFinite(Number(daySettings.walkIns))) daySettings.walkIns = 0;
  renderReservationData();
  scheduleReleaseRefresh();
}
async function saveImportedEvent(event, date) {
  if (event.status === "cancelled") {
    const old = await getDoc(doc(db, "reservations", event.id));
    if (old.exists()) await updateDoc(old.ref, { status: "cancelled", updatedAt: serverTimestamp() });
    return;
  }
  const ref = doc(db, "reservations", event.id);
  const old = await getDoc(ref);
  const previous = old.exists() ? old.data() : {};
  // Só o que a equipe digitou: as linhas do RH (site/manuais) já são reservas próprias no Firestore.
  const parsedPeople = manualPeople(event);
  const people = previous.peopleOverride === true ? previous.people : parsedPeople;
  await setDoc(ref, {
    googleEventId: event.id, googleCalendarId: RESERVATION_CALENDAR_ID, date,
    name: event.summary || "Reserva sem nome", description: manualDescription(event),
    onlyRhLines: onlyRhLines(event),
    people: Number.isFinite(Number(people)) && people !== null ? Number(people) : null,
    peopleParsed: parsedPeople, peopleOverride: previous.peopleOverride === true,
    // Excluída no RH só some do RH. Se o evento mudou na agenda depois disso (equipe digitou de novo), volta.
    status: previous.status === "cancelled" && event.updated && event.updated !== previous.sourceUpdatedAt ? "pending" : (previous.status || "pending"),
    actualPeople: previous.actualPeople == null ? null : previous.actualPeople,
    allDay: Boolean(event.start && event.start.date), sourceUpdatedAt: event.updated || null,
    updatedAt: serverTimestamp(), createdAt: previous.createdAt || serverTimestamp()
  }, { merge: true });
}
async function importReservations() {
  const button = document.getElementById("syncReservations");
  if (button) { button.disabled = true; button.textContent = "Importando..."; }
  setStatus("Consultando a agenda de reservas...", false);
  try {
    if (!reservationToken) await requestReservationToken();
    const events = await listReservationsForDate(currentDate);
    let imported = 0;
    for (const event of events) {
      await saveImportedEvent(event, currentDate);
      if (event.status !== "cancelled") imported++;
    }
    await loadSavedData();
    setStatus(imported + " reserva(s) importada(s)/atualizada(s). A agenda original não foi alterada.", false);
  } catch (error) {
    console.error("RH Città — importação de reservas:", error);
    setStatus("Não foi possível importar: " + error.message, true);
  } finally {
    if (button) { button.disabled = false; button.textContent = "Importar / atualizar reservas"; }
  }
}
async function listReservationsForMonth(month) {
  const start = monthStart(month), end = nextMonth(month) + "-01";
  const timeMin = encodeURIComponent(start + "T00:00:00-03:00");
  const timeMax = encodeURIComponent(end + "T00:00:00-03:00");
  let pageToken = "";
  const events = [];
  do {
    let path = "/calendars/" + encodeURIComponent(RESERVATION_CALENDAR_ID) +
      "/events?maxResults=2500&showDeleted=true&singleEvents=true&timeMin=" + timeMin + "&timeMax=" + timeMax;
    if (pageToken) path += "&pageToken=" + encodeURIComponent(pageToken);
    const result = await calendarGet(path);
    events.push(...(result.items || []));
    pageToken = result.nextPageToken || "";
  } while (pageToken);
  return events.filter(event => isReservationEvent(event) && eventDate(event) >= start && eventDate(event) < end);
}
async function importReservationsForMonth() {
  const button = document.getElementById("syncReservationsMonth");
  if (button) { button.disabled = true; button.textContent = "Importando mês..."; }
  setStatus("Consultando todas as reservas do mês...", false);
  try {
    if (!reservationToken) await requestReservationToken();
    const events = await listReservationsForMonth(currentMonth);
    let imported = 0;
    for (const event of events) {
      await saveImportedEvent(event, eventDate(event));
      if (event.status !== "cancelled") imported++;
    }
    await loadMonthlyData();
    if (currentDate.startsWith(currentMonth)) await loadSavedData();
    setStatus(imported + " reserva(s) importada(s)/atualizada(s) no mês. A agenda original não foi alterada.", false);
  } catch (error) {
    setStatus("Não foi possível importar o mês: " + error.message, true);
  } finally {
    if (button) { button.disabled = false; button.textContent = "Importar mês"; }
  }
}
async function loadMonthlyData() {
  const start = monthStart(currentMonth), end = nextMonth(currentMonth) + "-01";
  const [reservations, settings, shifts, employees, unavailable] = await Promise.all([
    getDocs(query(collection(db, "reservations"), where("date", ">=", start), where("date", "<", end))),
    getDocs(query(collection(db, "reservation_day_settings"), where("date", ">=", start), where("date", "<", end))),
    getDocs(query(collection(db, "shifts"), where("date", ">=", start), where("date", "<", end))),
    getDocs(collection(db, "employees")),
    // Indisponibilidades avisadas pela equipe (a mesma lista da tela Escala). Se falhar, o calendário segue sem elas.
    getDocs(query(collection(db, "availability"), where("date", ">=", start), where("date", "<", end))).catch(error => {
      console.warn("RH Città — indisponibilidades do mês:", error?.code || error);
      return null;
    })
  ]);
  monthlyReservations = reservations.docs.map(item => ({ id: item.id, ...item.data() }));
  monthlySettings = settings.docs.map(item => item.data());
  monthlyShifts = shifts.docs.map(item => ({ id: item.id, ...item.data() })).filter(item => item.status !== "cancelled");
  monthlyEmployeeNames = Object.fromEntries(employees.docs.map(item => [item.id, item.data().fullName || item.data().email || "Freelancer"]));
  monthlyEmployeeRoles = Object.fromEntries(employees.docs.map(item => [item.id, item.data().roles]));
  monthlyUnavailable = unavailable ? unavailable.docs.map(item => ({ id: item.id, ...item.data() })) : [];
  renderMonthlyView();
}
function operationMonth() {
  return buildOperationMonth({
    month: currentMonth, reservations: monthlyReservations, settings: monthlySettings,
    shifts: monthlyShifts, unavailable: monthlyUnavailable, names: monthlyEmployeeNames, roles: monthlyEmployeeRoles, closedDates: publicConfig.closedDates,
    fromDate: todayInSaoPaulo()
  });
}
function sentenceCase(text) {
  const value = String(text || "").toLowerCase();
  return value.charAt(0).toUpperCase() + value.slice(1);
}
function operationDayAriaLabel(day) {
  const parts = [dateLabel(day.date)];
  if (day.closed) parts.push(closedDateLabel(publicConfig.closedDates, day.date));
  parts.push(day.booking.people + " pessoas previstas");
  parts.push(day.team.scheduled + " na escala de " + day.need.total + " necessários");
  if (day.team.pending) parts.push(day.team.pending + " sem resposta");
  if (day.team.declined) parts.push(day.team.declined + " não vão");
  if (day.off.length) parts.push(day.off.length + " indisponíveis");
  return parts.join(", ");
}
function renderMonthlyView() {
  const host = document.getElementById("reservationMonthlyCalendar");
  const title = document.getElementById("reservationMonthLabel");
  if (!host || !title) return;
  title.textContent = monthLabel(currentMonth);
  const data = operationMonth();
  const today = todayInSaoPaulo();
  if (!selectedOperationDay || !selectedOperationDay.startsWith(currentMonth)) {
    selectedOperationDay = today.startsWith(currentMonth) ? today : "";
  }
  let html = ["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"].map(d => '<div class="reservation-month-weekday">' + d + '</div>').join("");
  for (let i = 0; i < data.offset; i++) html += '<div class="reservation-month-empty"></div>';
  data.days.forEach(day => {
    const people = day.booking.people;
    const level = people >= 80 ? "high" : people >= 40 ? "medium" : "low";
    const flags = (day.team.pending ? '<span class="op-flag op-flag-pending">⏳' + day.team.pending + '</span>' : '') +
      (day.team.declined ? '<span class="op-flag op-flag-declined">✕' + day.team.declined + '</span>' : '') +
      (day.off.length ? '<span class="op-flag op-flag-off">🚫' + day.off.length + '</span>' : '');
    const team = day.closed ? '<span class="op-closed">Fechado</span>' : day.status === "none" ? '' :
      '<span class="op-team op-team-' + day.status + '"><b>' + day.team.scheduled + '/' + day.need.total + '</b><small class="op-long"> equipe</small></span>';
    html += '<button type="button" class="reservation-month-day ' + level + (day.closed ? ' is-closed' : '') + (day.date === today ? ' is-today' : '') + (day.date === selectedOperationDay ? ' is-selected' : '') +
      '" data-select-operation-day="' + day.date + '" aria-pressed="' + (day.date === selectedOperationDay) + '" aria-label="' + escapeHtml(operationDayAriaLabel(day)) + '">' +
      '<span class="reservation-month-day-number">' + Number(day.date.slice(8)) + '</span>' +
      '<strong class="op-people' + (people ? '' : ' is-zero') + '">' + (people ? people : '–') + (people ? '<small class="op-long"> pessoas</small>' : '') + '</strong>' +
      team + (flags ? '<span class="op-flags">' + flags + '</span>' : '') +
      (day.booking.missing ? '<em class="op-long">' + day.booking.missing + ' sem quantidade</em>' : '') + '</button>';
  });
  const trailing = (7 - ((data.offset + data.days.length) % 7)) % 7;
  for (let i = 0; i < trailing; i++) html += '<div class="reservation-month-empty"></div>';
  host.innerHTML = html;
  const summary = document.getElementById("reservationMonthSummary");
  if (summary) summary.innerHTML =
    '<div><strong>' + data.totals.reservations + '</strong><span>reservas no mês</span></div>' +
    '<div><strong>' + data.totals.people + '</strong><span>pessoas previstas somadas por dia</span></div>' +
    '<div class="' + (data.totals.shortDays ? 'op-summary-alert' : '') + '"><strong>' + data.totals.shortDays + '</strong><span>dias a partir de hoje com equipe abaixo do previsto</span></div>' +
    '<div><strong>' + data.totals.pendingResponses + '</strong><span>escalas a partir de hoje sem resposta</span></div>';
  renderOperationDayDetail(data);
}
function teamResponseTag(response) {
  if (response === "confirmed") return '<span class="op-tag op-tag-ok">Vou</span>';
  if (response === "declined") return '<span class="op-tag op-tag-no">Não posso</span>';
  return '<span class="op-tag op-tag-wait">Sem resposta</span>';
}
function renderOperationDayDetail(data) {
  const host = document.getElementById("operationDayDetail");
  if (!host) return;
  const day = (data || operationMonth()).days.find(item => item.date === selectedOperationDay);
  if (!day) {
    host.innerHTML = '<p class="muted op-detail-empty">Toque em um dia para ver reservas, equipe e indisponibilidades.</p>';
    return;
  }
  const b = day.booking;
  const bookingLines = [
    b.reservations + ' reserva(s) · ' + b.booked + ' pessoa(s)',
    b.walkIns ? '+ ' + b.walkIns + ' sem reserva (estimativa)' : '',
    b.missing ? b.missing + ' reserva(s) sem quantidade' : '',
    b.pending ? b.pending + ' pedido(s) do site a confirmar' : ''
  ].filter(Boolean).map(line => '<li>' + escapeHtml(line) + '</li>').join("");
  const roles = day.need.byRole.map(role => {
    const have = day.team.byRole.find(item => item.key === role.key).count;
    const cls = role.needed && have < role.needed ? ' is-short' : '';
    return '<div class="op-role' + cls + '"><span>' + escapeHtml(role.label) + '</span><b>' + have + '/' + role.needed + '</b></div>';
  }).join("") + (day.team.others ? '<div class="op-role"><span>Outras funções</span><b>' + day.team.others + '</b></div>' : '');
  const people = day.team.people.length
    ? '<ul class="op-people-list">' + day.team.people.map(item => '<li><span><b>' + escapeHtml(item.name) + '</b>' + '<small>' + escapeHtml(item.role ? item.role + (item.fromProfile ? ' (pela ficha)' : '') : 'Sem setor: marque a função na ficha') + '</small></span>' + teamResponseTag(item.response) + '</li>').join("") + '</ul>'
    : '<p class="muted">Ninguém escalado.</p>';
  const off = day.off.length
    ? '<ul class="op-people-list">' + day.off.map(item => '<li><span><b>' + escapeHtml(item.name) + '</b>' + (item.reason ? '<small>' + escapeHtml(item.reason) + '</small>' : '') + '</span><span class="op-tag op-tag-off">Indisponível</span></li>').join("") + '</ul>'
    : '<p class="muted">Ninguém avisou indisponibilidade.</p>';
  host.innerHTML = '<div class="op-detail-head"><div><div class="eyebrow">DIA SELECIONADO</div><h3>' + escapeHtml(sentenceCase(dateLabel(day.date))) + '</h3></div>' +
    '<div class="op-detail-actions"><button type="button" class="btn btn-dark btn-small" data-open-reservation-day="' + day.date + '">Ver reservas do dia</button>' +
    '<button type="button" class="btn btn-outline btn-small" data-open-scale-day="' + day.date + '" data-scale-note="' + escapeHtml(scaleNeedNote(day.need, day.team.scheduled)) + '">Montar escala</button></div></div>' +
    closedDayBox(day.date, { reservations: b.reservations, people: b.booked, scheduled: day.team.scheduled }) +
    '<div class="op-detail-grid">' +
    '<section><h4>Reservas · ' + b.people + ' pessoas previstas</h4><ul class="op-lines">' + bookingLines + '</ul></section>' +
    '<section><h4>Equipe · ' + day.team.scheduled + ' de ' + day.need.total + ' necessários</h4><div class="op-roles">' + roles + '</div>' + people + '</section>' +
    '<section><h4>Indisponíveis · ' + day.off.length + '</h4>' + off + '</section></div>';
}
// Dia sem expediente: marca em reservation_public/config (closedDates). O site deixa de aceitar pedidos na data;
// reservas e escalas que já existem não são canceladas, só mostradas aqui para a gestão resolver.
function closedDayPending({ reservations, people, scheduled }) {
  return [
    reservations ? reservations + (reservations === 1 ? " reserva" : " reservas") + (people ? " (" + people + (people === 1 ? " pessoa)" : " pessoas)") : "") : "",
    scheduled ? scheduled + (scheduled === 1 ? " pessoa na escala" : " pessoas na escala") : ""
  ].filter(Boolean).join(" e ");
}
// O Google não é avisado pelo RH: o lembrete leva à busca do Città, onde a conta dona do perfil vê "Editar perfil".
const GOOGLE_PROFILE_URL = "https://www.google.com/search?q=Citt%C3%A0+Boteco+de+Vinhos+Limeira";
let reopenedDate = "";
function googleHoursNote(date, closed) {
  const day = date.slice(8) + "/" + date.slice(5, 7);
  return '<div class="closed-day-google"><p><b>' + (closed ? 'Marque ' + day + ' como fechado no Google também.' : 'Se ' + day + ' está fechado no Google, apague a data lá.') + '</b>' +
    '<small>Com a conta Google do Città: Editar perfil › Horário › Horários especiais.</small></p>' +
    '<a class="btn btn-outline btn-small" href="' + GOOGLE_PROFILE_URL + '" target="_blank" rel="noopener noreferrer">Abrir no Google</a></div>';
}
function closedDayBox(date, counts) {
  const past = date < todayInSaoPaulo();
  const label = closedDateLabel(publicConfig.closedDates, date);
  const pending = closedDayPending(counts);
  const warn = text => '<p class="closed-day-warn">⚠ ' + escapeHtml(text) + '</p>';
  if (label) return '<div class="closed-day is-closed"><div><b>' + escapeHtml(label) + '</b><small>O site não aceita pedidos para esta data.</small></div>' +
    (past ? '' : '<button type="button" class="btn btn-outline btn-small" data-reopen-day="' + date + '">Voltar a abrir</button>') +
    (pending && !past ? warn("Ainda há " + pending + ". Nada foi cancelado: avise os clientes e a equipe.") : '') + (past ? '' : googleHoursNote(date, true)) + '</div>';
  if (past) return "";
  if (closedFormDate !== date) return '<div class="closed-day"><button type="button" class="btn btn-outline btn-small" data-close-day-form="' + date + '">Marcar sem expediente</button>' + (reopenedDate === date ? googleHoursNote(date, false) : '') + '</div>';
  return '<div class="closed-day is-form"><label>Motivo (opcional, o cliente vê no site)<input data-close-day-reason maxlength="' + CLOSED_REASON_MAX + '" placeholder="Ex.: Natal"></label>' +
    (pending ? warn("Este dia já tem " + pending + ". Nada será cancelado sozinho.") : '') +
    '<div class="closed-day-actions"><button type="button" class="btn btn-dark btn-small" data-close-day="' + date + '">Marcar ' + date.slice(8) + '/' + date.slice(5, 7) + ' sem expediente</button>' +
    '<button type="button" class="btn btn-outline btn-small" data-close-day-cancel>Cancelar</button></div></div>';
}
function renderClosedDay() {
  const host = document.getElementById("reservationClosedDay");
  if (!host) return;
  const counts = reservationCounts();
  const team = dayTeam(expectedPeople());
  host.innerHTML = closedDayBox(currentDate, { reservations: counts.activeReservations, people: counts.booked, scheduled: team ? team.scheduled : 0 });
}
function renderClosedDayViews() {
  renderClosedDay();
  if (!document.getElementById("reservationMonthlyView").hidden) renderMonthlyView();
}
async function setClosedDay(date, reason) {
  // merge: grava só esta data, sem mexer no resto da configuração da página. reason null = volta a abrir.
  await setDoc(doc(db, "reservation_public", "config"), {
    closedDates: { [date]: reason === null ? deleteField() : reason.trim().slice(0, CLOSED_REASON_MAX) },
    updatedAt: serverTimestamp(), updatedBy: auth.currentUser.uid
  }, { merge: true });
  closedFormDate = "";
  reopenedDate = reason === null ? date : "";
  // Relê só as datas: o quadro da página pode estar com edições ainda não salvas.
  const snap = await getDoc(doc(db, "reservation_public", "config"));
  publicConfig.closedDates = normalizeConfig(snap.data()).closedDates;
  renderClosedDayViews();
  setStatus(formatDateBR(date) + (reason === null ? " voltou a ser dia normal." : " marcado como sem expediente. O site não aceita pedidos nessa data."), false);
}
async function onClosedDayClick(event) {
  const open = event.target.closest("[data-close-day-form]");
  const save = event.target.closest("[data-close-day]");
  const reopen = event.target.closest("[data-reopen-day]");
  if (open) {
    const box = open.closest(".closed-day").parentElement;
    closedFormDate = open.dataset.closeDayForm;
    renderClosedDayViews();
    box.querySelector("[data-close-day-reason]")?.focus();
    return;
  }
  if (event.target.closest("[data-close-day-cancel]")) { closedFormDate = ""; renderClosedDayViews(); return; }
  const button = save || reopen;
  if (!button) return;
  const box = button.closest(".closed-day");
  button.disabled = true;
  try {
    await setClosedDay(save ? save.dataset.closeDay : reopen.dataset.reopenDay, save ? box.querySelector("[data-close-day-reason]").value : null);
  } catch (error) {
    console.error(error);
    button.disabled = false;
    box.querySelector(".form-error")?.remove();
    box.insertAdjacentHTML("beforeend", '<p class="form-error">Não foi possível salvar. Confira a internet e tente de novo.</p>');
  }
}
function setReservationView(view, contact = null) {
  document.getElementById("reservationDailyView").hidden = view !== "daily";
  document.getElementById("reservationMonthlyView").hidden = view !== "monthly";
  document.getElementById("reservationCustomersView").hidden = view !== "customers";
  document.getElementById("showCustomers").classList.toggle("active", view === "customers");
  document.getElementById("showDailyReservations").classList.toggle("active", view === "daily");
  document.getElementById("showMonthlyReservations").classList.toggle("active", view === "monthly");
  if (view === "customers") return openCustomers(document.getElementById("reservationCustomersView"), true, contact);
  if (view === "monthly") loadMonthlyData().catch(error => setStatus("Erro ao carregar mês: " + error.message, true));
}
function scheduleReleaseRefresh() {
  if (releaseRefreshTimer) clearTimeout(releaseRefreshTimer);
  if (currentDate !== todayInSaoPaulo()) return;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
  }).formatToParts(new Date());
  const get = type => Number(parts.find(part => part.type === type).value);
  const minutesNow = get("hour") * 60 + get("minute") + get("second") / 60;
  const minutesUntilRelease = 20 * 60 - minutesNow;
  if (minutesUntilRelease > 0) {
    releaseRefreshTimer = setTimeout(() => renderReservationData(), minutesUntilRelease * 60000 + 500);
  }
}
// A lista é só de leitura: todas as reservas contam a noite toda (sem corte das 20h).
// Reservas antigas marcadas como "arrived"/"released" pelos botões removidos continuam respeitadas.
function reservationPeople(item) {
  if (item.status === "released" || item.status === "cancelled") return 0;
  const people = Number(item.people);
  if (!Number.isFinite(people) || people <= 0) return 0;
  if (item.status === "arrived" && item.actualPeople != null && Number.isFinite(Number(item.actualPeople))) return Number(item.actualPeople);
  return people;
}
function reservationCounts() {
  let booked = 0, missingCount = 0, activeReservations = 0;
  currentReservations.forEach(item => {
    if (item.status === "cancelled") return;
    // Cada cliente digitado na agenda conta como uma reserva, igual às do site e do RH.
    activeReservations += reservationUnits(item);
    const people = Number(item.people);
    if (item.people == null || !Number.isFinite(people) || people <= 0) missingCount++;
    else booked += reservationPeople(item);
  });
  return { booked, missingCount, activeReservations };
}
function expectedPeople() {
  return reservationCounts().booked + Math.max(0, Number(daySettings.walkIns) || 0);
}
// Equipe já escalada no dia, com a mesma conta de setor do calendário do mês.
function dayTeam(people) {
  if (!dayScale) return null;
  const names = Object.fromEntries(dayScale.employees.map(item => [item.id, item.fullName || item.email || "Freelancer"]));
  const roles = Object.fromEntries(dayScale.employees.map(item => [item.id, item.roles]));
  return { ...dayTeamSummary(dayScale.shifts, names, roles, staffNeeded(people)), off: dayUnavailable(dayScale.unavailable, names) };
}
function staffingState(needed, have) {
  if (have === null) return { cls: needed ? "success" : "muted", text: needed ? "Dentro da meta saudável" : "Sem previsão de equipe" };
  if (have < needed) return { cls: "warning", text: needed - have === 1 ? "Falta 1 na escala" : "Faltam " + (needed - have) + " na escala" };
  if (needed) return { cls: "success", text: "Escala completa" };
  return { cls: "muted", text: have ? "Sem público previsto" : "Sem previsão de equipe" };
}
function staffingMarkup(people, team) {
  return STAFFING.map(role => {
    const count = people > 0 ? Math.ceil(people / role.healthy) : 0;
    const have = team ? team.byRole.find(item => item.key === role.key).count : null;
    const state = staffingState(count, have);
    const names = team ? team.people.filter(item => item.roleKey === role.key && item.response !== "declined").map(item => item.name).join(", ") : "";
    return '<button type="button" class="reservation-staff-card reservation-staff-select" data-staff-role="' + role.key + '" data-staff-label="' + escapeHtml(role.label) + '"><div><b>' + role.label + '</b><small>' +
      role.healthy + ' clientes por profissional · atenção acima de ' + role.attention +
      '</small></div><strong>' + (have === null ? count : have + ' de ' + count) + '</strong><span class="reservation-state ' + state.cls + '">' + state.text + '</span>' +
      (names ? '<small class="reservation-staff-names">Na escala: ' + escapeHtml(names) + '</small>' : '') +
      '<small>Capacidade saudável com ' + count + ': ' + (count * role.healthy) + ' clientes</small><em>Toque para ver e escolher freelancer</em></button>';
  }).join("");
}
// Mesmo público usado no dimensionamento da tela (reservas + estimativa sem reserva).
function scaleNoteForCurrentDay() {
  const expected = reservationCounts().booked + Math.max(0, Number(daySettings.walkIns) || 0);
  const team = dayTeam(expected);
  return scaleNeedNote(staffNeeded(expected), team ? team.scheduled : null);
}
function staffingTeamNote(team) {
  if (!team) return '<p class="muted reservation-note">Não foi possível carregar a escala deste dia. Os números acima são só a previsão.</p>';
  const others = team.people.filter(item => item.roleKey === "other" && item.response !== "declined").map(item => item.role ? item.name + " (" + item.role + ")" : item.name);
  return others.length ? '<p class="muted reservation-note">Também na escala, fora destes setores ou sem função na ficha: ' + escapeHtml(others.join(", ")) + '.</p>' : "";
}
function staffingPickerRow(row) {
  const tags = (row.sector ? '<span class="op-tag op-tag-off">Na escala: ' + escapeHtml(row.sector) + '</span>' : '') +
    (row.scheduled ? teamResponseTag(row.response) : '') +
    (row.unavailable ? '<span class="op-tag op-tag-no">Avisou que não pode</span>' : '');
  return '<label' + (row.scheduled ? ' class="is-scheduled"' : '') + '><input type="checkbox" value="' + escapeHtml(row.uid) + '"' +
    (row.checked ? ' checked' : '') + (row.scheduled ? ' disabled' : '') + '><span>' + escapeHtml(row.name) + '</span>' + tags + '</label>';
}
function renderReservationData() {
  const list = document.getElementById("reservationList");
  const stats = document.getElementById("reservationStats");
  const walkInsInput = document.getElementById("walkInEstimate");
  const staffing = document.getElementById("reservationStaffing");
  if (!list || !stats || !walkInsInput || !staffing) return;
  const counts = reservationCounts();
  const basePeople = counts.booked;
  const walkIns = Math.max(0, Number(daySettings.walkIns) || 0);
  const expected = basePeople + walkIns;
  stats.innerHTML = [
    '<article class="stat-card"><div class="stat-top"><span>Reservas no dia</span><span>▦</span></div><strong>' + counts.activeReservations + '</strong><small>' + (publicConfig.maxPeoplePerNight ? 'Lotação do site: ' + (dayCount + dayCalendarCount) + ' de ' + publicConfig.maxPeoplePerNight + ' (site ' + dayCount + ' + agenda ' + dayCalendarCount + ')' : 'Registros encontrados') + '</small></article>',
    '<article class="stat-card"><div class="stat-top"><span>Pessoas reservadas</span><span>♙</span></div><strong>' + counts.booked + '</strong><small>Soma das reservas do dia</small></article>',
    '<article class="stat-card"><div class="stat-top"><span>Clientes sem reserva</span><span>+</span></div><strong>' + walkIns + '</strong><small>Estimativa informada</small></article>',
    '<article class="stat-card"><div class="stat-top"><span>Público usado no cálculo</span><span>◎</span></div><strong>' + expected + '</strong><small>Reservas + clientes sem reserva estimados</small></article>'
  ].join("");
  walkInsInput.value = walkIns;
  renderClosedDay();
  const team = dayTeam(expected);
  staffing.innerHTML = '<div class="reservation-staff-summary"><div><span class="eyebrow">PÚBLICO DE REFERÊNCIA</span><strong>' + expected + ' pessoas</strong><small>' +
    "Considera todas as reservas com quantidade informada + clientes sem reserva." +
    '</small></div><span class="reservation-provisional">Parâmetros iniciais</span></div><div class="reservation-staff-grid">' +
    staffingMarkup(expected, team) + '</div>' + staffingTeamNote(team) + '<div id="staffingEmployeePicker" class="staffing-employee-picker" hidden></div><p class="muted reservation-note">A previsão considera 100% das pessoas reservadas. Clientes sem reserva devem ser estimados manualmente. O ERP ainda não aplica uma taxa histórica de comparecimento.</p><div class="reservation-scale-action"><button class="btn btn-dark" id="scheduleTeamForDate" type="button">Escalar equipe para este dia</button><small>Abre a agenda de freelancers com a data já preenchida.</small></div>';
  if (!currentReservations.length) {
    list.innerHTML = '<p class="muted">Nenhuma reserva para esta data. As do site aparecem aqui sozinhas; as da agenda, em “Importar / atualizar reservas”.</p>';
    return;
  }
  const isToday = currentDate === todayInSaoPaulo();
  const reminderNotice = isToday && currentReservations.some(item => item.status !== "cancelled" && item.status !== "released" && (item.source !== "site" || item.status === "confirmed"))
    ? '<div class="rv-reminder-note">⏰ Reservas de hoje: toque em “Lembrar” para mandar “te esperamos hoje” pelo WhatsApp.</div>' : "";
  const missingNotice = counts.missingCount ? "<div class=\"reservation-missing-note\">" + counts.missingCount + " reserva(s) sem quantidade de pessoas. Informe a quantidade abaixo para que entrem no dimensionamento.</div>" : "";
  list.innerHTML = reminderNotice + missingNotice + currentReservations.map(item => {
    const cancelled = item.status === "cancelled" || item.status === "released";
    const peopleNumber = Number(item.people);
    const hasPeople = item.people != null && Number.isFinite(peopleNumber) && peopleNumber > 0;
    const badge = '<span class="reservation-count-actions">' +
      (cancelled
        ? '<span class="reservation-state muted">' + (item.status === "cancelled" ? "Cancelada" : "Liberada") + '</span>'
        : hasPeople
          ? '<span class="reservation-people">' + reservationPeople(item) + ' pessoas</span>'
          : '<span class="reservation-state warning">Sem quantidade</span>') +
      (!cancelled ? '<button class="btn btn-outline btn-small reservation-edit-people" type="button" data-edit-people="' + escapeHtml(item.id) + '" aria-label="Editar quantidade de pessoas de ' + escapeHtml(item.name || "reserva") + '" title="Editar quantidade">✎</button>' : '') +
      '</span>';
    // Quantidade editável em qualquer reserva ativa; valores importados ficam protegidos
    // contra sobrescrita na próxima leitura do Google Calendar.
    const peopleControl = !cancelled
      ? '<div class="reservation-people-editor" data-people-editor="' + escapeHtml(item.id) + '" hidden><label>Quantidade de pessoas<input type="number" min="1" max="300" step="1" inputmode="numeric" data-people-input="' + escapeHtml(item.id) + '" value="' + (hasPeople ? escapeHtml(String(peopleNumber)) : '') + '" placeholder="Informar quantidade"></label><div class="reservation-row-actions"><button class="btn btn-outline btn-small" type="button" data-save-reservation="' + escapeHtml(item.id) + '">Salvar</button></div></div>'
      : "";
    const tableControl = !cancelled ? '<div class="reservation-table-control"><span>🪑 Mesa: <b>' + (item.tableNumber ? escapeHtml(item.tableNumber) : "A definir") + '</b></span><button class="btn btn-outline btn-small" type="button" data-edit-table="' + escapeHtml(item.id) + '">Definir mesa</button></div>' : "";
    // Uma linha por grupo quando a descrição traz "Nome - N pessoas".
    if (item.source === "site") return siteReservationRow(item, cancelled, badge, false, isToday, peopleControl, tableControl);
    if (!cancelled && agendaGuests(item).some(guest => guest.people)) return agendaGuestRows(item, badge, peopleControl, isToday);
    // A linha "Total RH" não é um grupo; sem ela, a posição é a mesma usada ao editar.
    const guests = parseReservationGuests(withoutTotalLine(item.description));
    const details = (guests.length
      ? '<ul class="reservation-guests">' + guests.map((guest, guestIndex) => {
          const guestTable = String(item.guestTables?.[guestIndex]?.tableNumber || (guests.length === 1 ? item.tableNumber : "") || "").trim();
          return '<li><span><b>' + escapeHtml(guest.name || "Sem nome") + '</b>' + (guest.note ? '<small>' + escapeHtml(guest.note) + '</small>' : '') +
            '<small class="reservation-guest-table">🪑 Mesa: <b>' + (guestTable ? escapeHtml(guestTable) : 'A definir') + '</b></small>' +
            '<button class="btn btn-outline btn-small" type="button" data-edit-guest-table="' + escapeHtml(item.id) + '" data-guest-index="' + guestIndex + '">Definir mesa</button></span>' +
            '<span class="rv-guest-end">' + (!cancelled && guest.name ? guestWhatsAppButtons({ name: guest.name, people: guest.people, date: item.date || currentDate, phone: phoneInText(guest.name + " " + guest.note) }, isToday) : '') +
            (guest.people ? '<button class="reservation-guest-people" type="button" data-edit-guest="' + escapeHtml(item.id) + '" data-guest-index="' + guestIndex + '" aria-label="Editar quantidade de ' + escapeHtml(guest.name || "grupo") + '" title="Toque para editar">' + guest.people + '</button>' : '') + '</span></li>';
        }).join("") + '</ul>'
      : '<small>' + escapeHtml((item.description || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 180) || "Sem observações") + '</small>') +
      (item.accessibilityNeeded ? '<div class="rv-accessibility-note">♿ <b>Acessibilidade — preparar salão</b>' + (item.accessibilityNotes ? '<small>' + escapeHtml(item.accessibilityNotes) + '</small>' : '') + '</div>' : '');
    const syncState = item.source === "rh_manual"
      ? (item.calendarSyncStatus === "synced" || item.googleEventId ? '<small class="rv-agenda-ok">📅 Sincronizada com Google</small>'
        : item.calendarSyncStatus === "error" || item.calendarError ? '<small class="rv-agenda-err">⚠ Falha na agenda: ' + escapeHtml(item.calendarError || "verifique a conexão") + '</small>'
        : '<small class="muted">⏳ Sincronização pendente</small>') : "";
    const manualActions = item.source === "rh_manual"
      ? (cancelled && item.calendarSyncStatus !== "synced"
        ? '<div class="reservation-row-actions"><button class="btn btn-outline btn-small" type="button" data-retry-rh-sync="' + escapeHtml(item.id) + '">Tentar remover da agenda</button></div>'
        : !cancelled
          ? '<div class="reservation-row-actions">' + manualWhatsAppButtons(item, isToday) + '<button class="btn btn-outline btn-small" type="button" data-edit-rh-reservation="' + escapeHtml(item.id) + '">Editar</button><button class="btn btn-outline btn-small" type="button" data-retry-rh-sync="' + escapeHtml(item.id) + '">Tentar sincronizar</button><button class="btn btn-outline btn-small" type="button" data-cancel-rh-reservation="' + escapeHtml(item.id) + '">Cancelar</button><button class="btn btn-outline btn-small reservation-delete-button" type="button" data-delete-reservation="' + escapeHtml(item.id) + '" title="Excluir reserva">🗑 Excluir</button></div>'
          : "") : "";
    // Vindas da agenda: com grupos, ver agendaGuestRows. Sem grupos, só dá para ocultar no RH.
    const genericDelete = !cancelled && item.source !== "site" && item.source !== "rh_manual" && !guests.length
      ? '<div class="reservation-row-actions"><button class="btn btn-outline btn-small reservation-delete-button" type="button" data-delete-reservation="' + escapeHtml(item.id) + '" title="Ocultar no RH">Ocultar no RH</button></div>'
      : "";
    return '<article class="reservation-row" data-reservation-row="' + escapeHtml(item.id) + '">' +
      '<div class="reservation-row-main"><div>' + (item.source === "rh_manual" ? customerButton(item, item.name || "Reserva") : '<b>' + escapeHtml(item.name || "Reserva") + '</b>') + syncState + '</div>' + badge + '</div>' + details + peopleControl + (guests.length ? "" : tableControl) + attendanceControl(item) + manualActions + genericDelete +
      (isToday && !cancelled && !guests.length && item.source !== "rh_manual" ? '<div class="reservation-row-actions rv-site-actions">' + reminderButton({ name: "", people: hasPeople ? peopleNumber : 0, phone: phoneInText(item.name + " " + item.description) }) + '</div>' : '') + '</article>';
  }).join("");
}
// Reservas digitadas no evento RESERVAS: um cartão por cliente, igual aos das reservas do site e do RH
// (pedido do Ronan, 23/12/2026). "Remover" apaga a linha no Google. A linha do evento só aparece quando
// sobra algo para conferir: total diferente da soma dos nomes ou texto sem quantidade de pessoas.
function agendaGuestRows(item, badge, peopleControl, isToday) {
  const guests = agendaGuests(item);
  const row = (guest, index) => {
    const target = escapeHtml(item.id) + '" data-guest-index="' + index + '"';
    const name = escapeHtml(guest.name || "grupo");
    const table = String(item.guestTables?.[index]?.tableNumber || (guests.length === 1 ? item.tableNumber : "") || "").trim();
    return '<article class="reservation-row" data-reservation-row="' + escapeHtml(guest.id) + '">' +
      '<div class="reservation-row-main"><div>' + customerButton(item, guest.name || "Sem nome", index) +
      '<small class="rv-agenda-ok">📅 Digitada na agenda</small>' +
      (guest.phone ? '<small>📱 <a href="' + escapeHtml(whatsappLink(guest.phone)) + '" target="_blank" rel="noopener">' + escapeHtml(formatPhoneBR(guest.phone)) + '</a></small>' : '') +
      (guest.note ? '<small>' + escapeHtml(guest.note) + '</small>' : '') + '</div>' +
      '<span class="reservation-count-actions"><span class="reservation-people">' + guest.people + (guest.people === 1 ? ' pessoa' : ' pessoas') + '</span>' +
      '<button class="btn btn-outline btn-small reservation-edit-people" type="button" data-edit-guest="' + target + ' aria-label="Editar quantidade de ' + name + '" title="Editar quantidade">✎</button></span></div>' +
      '<div class="reservation-table-control"><span>🪑 Mesa: <b>' + (table ? escapeHtml(table) : "A definir") + '</b></span><button class="btn btn-outline btn-small" type="button" data-edit-guest-table="' + target + '>Definir mesa</button></div>' +
      attendanceControl(guest) +
      '<div class="reservation-row-actions">' + guestWhatsAppButtons(guest, isToday) + guestPhoneControl(guest) +
      (item.googleEventId ? '<button class="btn btn-outline btn-small reservation-delete-button" type="button" data-remove-guest="' + target + ' aria-label="Remover ' + name + ' da agenda" title="Remover da agenda">Remover</button>' : '') + '</div></article>';
  };
  const loose = guests.filter(guest => !guest.people).map(guest => guest.name).filter(Boolean);
  const sum = guests.reduce((total, guest) => total + (guest.people || 0), 0);
  const check = [
    reservationPeople(item) !== sum ? "O total do evento é diferente da soma dos nomes (" + sum + ")." : "",
    loose.length ? "Texto sem quantidade: " + loose.join(", ") : ""
  ].filter(Boolean);
  return guests.map((guest, index) => guest.people ? row(guest, index) : "").join("") + (check.length
    ? '<article class="reservation-row" data-reservation-row="' + escapeHtml(item.id) + '"><div class="reservation-row-main"><div><b>Conferir o evento ' + escapeHtml(item.name || "RESERVAS") + '</b>' +
      check.map(text => '<small>' + escapeHtml(text) + '</small>').join("") + '</div>' + badge + '</div>' + peopleControl + '</article>'
    : "");
}
// Reserva feita pela página pública (reservar.html): horário, WhatsApp e observação.
// Pedido do site só vale depois que a equipe confirma pelo WhatsApp (status pending -> confirmed).
// Botão de lembrete no dia: abre o WhatsApp com "te esperamos hoje" (sem telefone, a pessoa escolhe o contato).
function reminderButton(reservation) {
  return '<a class="btn btn-outline btn-small rv-remind" href="' + escapeHtml(reminderLink(reservation, holdAnswer(publicConfig))) + '" target="_blank" rel="noopener">⏰ Lembrar</a>';
}
// Reserva manual (já entra confirmada): botão para mandar a confirmação pelo WhatsApp e, no dia, o lembrete.
// Usa o WhatsApp cadastrado ou um número escrito na observação; sem número, a pessoa escolhe o contato.
function manualWhatsAppButtons(item, isToday) {
  const contact = { ...item, phone: onlyDigitsPhone(item.phone) || phoneInText(item.note || item.description) };
  return '<a class="btn btn-dark btn-small rv-whats" href="' + escapeHtml(confirmationLink(contact, holdAnswer(publicConfig))) + '" target="_blank" rel="noopener">💬 Confirmar no WhatsApp</a>' +
    (isToday ? reminderButton(contact) : '');
}
function onlyDigitsPhone(value) {
  return phoneInText(value) || String(value || "").replace(/\D/g, "");
}
// Grupo da agenda (linha do evento RESERVAS): confirmar pelo WhatsApp e, no dia, lembrar.
// O telefone vem do texto da linha (nome ou observação); sem número, a pessoa escolhe o contato.
function guestWhatsAppButtons(guest, isToday) {
  const contact = { ...guest, name: contactFromText(guest.name).name || guest.name };
  return '<a class="btn btn-dark btn-small rv-whats" href="' + escapeHtml(confirmationLink(contact, holdAnswer(publicConfig))) + '" target="_blank" rel="noopener">💬 Confirmar no WhatsApp</a>' +
    (isToday ? reminderButton(contact) : '');
}
// Pedido sem confirmação: sugere outra data pelo WhatsApp (não muda nada no sistema).
function suggestSiteAlternative(id) {
  const item = findSiteReservation(id);
  if (!item || !item.phone) {
    setStatus("Este pedido não tem WhatsApp válido cadastrado.", true);
    return;
  }
  const alternative = prompt("Qual outra data você quer sugerir? Ex.: sábado, 27/12");
  if (!alternative || !alternative.trim()) return;
  window.open(messageLink(item.phone, alternativeMessage(item, alternative)), "_blank", "noopener");
}
// "O cliente veio?": um toque marca e os botões dão lugar à resposta por extenso, com "Desfazer". Só no dia ou depois.
function attendanceControl(item) {
  if (!canMarkAttendance(item, todayInSaoPaulo())) return "";
  const current = attendanceOf(item);
  const option = (value, label) => '<button class="btn btn-outline btn-small" type="button" data-attendance="' + value + '" data-attendance-id="' + escapeHtml(item.id) + '">' + label + '</button>';
  if (current) return '<div class="reservation-attendance is-' + current + '"><b>' + (current === "came" ? "✓ Cliente veio" : "✕ Cliente não veio") + '</b>' + option(current, "Desfazer") + '</div>';
  return '<div class="reservation-attendance" role="group" aria-label="' + escapeHtml((item.name || "Cliente") + " veio?") + '"><span>O cliente veio?</span>' +
    option("came", "✓ Veio") + option("no_show", "✕ Não veio") + '</div>';
}
// Grupo da agenda: o que a gestão marca fica em `guestInfo` da reserva importada; o evento do Google não muda.
function findAgendaGuest(id) {
  return currentReservations.flatMap(agendaGuests).find(guest => guest.id === id);
}
async function saveGuestInfo(guest, change, local) {
  await setDoc(doc(db, "reservations", guest.reservationId), { guestInfo: { [guest.guestKey]: change }, updatedAt: serverTimestamp() }, { merge: true });
  const item = currentReservations.find(reservation => reservation.id === guest.reservationId);
  if (item) item.guestInfo = { ...item.guestInfo, [guest.guestKey]: { ...item.guestInfo?.[guest.guestKey], ...local } };
  forgetCustomers();
  renderReservationData();
}
function guestPhoneControl(guest) {
  if (guest.phoneInLine && !guest.phoneTyped) return "";
  return '<button class="btn btn-outline btn-small" type="button" data-guest-phone="' + escapeHtml(guest.id) + '" aria-label="' + escapeHtml((guest.phoneTyped ? "Trocar" : "Pôr") + " telefone de " + guest.name) + '">' + (guest.phoneTyped ? 'Trocar telefone' : 'Pôr telefone') + '</button>';
}
async function editGuestPhone(id) {
  const guest = findAgendaGuest(id);
  if (!guest) throw new Error("Grupo não encontrado. Atualize a lista.");
  // Sem telefone ainda: sugere o do cadastro quando só um cliente tem esse nome.
  let known = "";
  if (!guest.phone) try { known = phoneForName(await loadCustomers(), guest.name); } catch (error) { console.warn("RH Città — telefone do cadastro:", error?.code || error); }
  const typed = prompt("WhatsApp de " + guest.name + ", com DDD:" + (known ? "\n(encontrado no cadastro pelo nome, confira)" : ""), formatPhoneBR(guest.phone || known));
  if (typed === null) return;
  const phone = customerKey(typed);
  if (typed.trim() && !phone) { setStatus("Informe um WhatsApp com DDD, como (19) 99999-9999.", true); return; }
  await saveGuestInfo(guest, { phone: phone || deleteField() }, { phone });
  setStatus(guest.name + (phone ? ": telefone salvo. Já aparece em Clientes." : ": telefone retirado."), false);
}
async function markGuestAttendance(guest, value) {
  if (!canMarkAttendance(guest, todayInSaoPaulo())) return;
  const next = attendanceOf(guest) === value ? "" : value;
  await saveGuestInfo(guest, { attendance: next || deleteField(), attendanceAt: serverTimestamp(), attendanceBy: auth.currentUser.uid }, { attendance: next });
  document.querySelector('[data-attendance="' + value + '"][data-attendance-id="' + CSS.escape(guest.id) + '"]')?.focus({ preventScroll: true });
  setStatus(guest.name + (next === "came" ? ": marcado que veio." : next === "no_show" ? ": marcado que não veio. Não conta como visita." : ": marcação desfeita.") +
    (next && !guest.phone ? " Para entrar em Clientes, toque em Pôr telefone." : ""), false);
}
async function markAttendance(id, value) {
  const guest = findAgendaGuest(id);
  if (guest) return markGuestAttendance(guest, value);
  const item = currentReservations.find(reservation => reservation.id === id);
  if (!item || !canMarkAttendance(item, todayInSaoPaulo())) return;
  const next = attendanceOf(item) === value ? "" : value;
  await updateDoc(doc(db, "reservations", id), {
    attendance: next || deleteField(), attendanceAt: serverTimestamp(), attendanceBy: auth.currentUser.uid,
    // Marcação do botão antigo ("arrived"): volta a confirmada para a escolha nova valer.
    ...(item.status === "arrived" ? { status: "confirmed" } : {}), updatedAt: serverTimestamp()
  });
  item.attendance = next;
  if (item.status === "arrived") item.status = "confirmed";
  renderReservationData();
  document.querySelector('[data-attendance="' + value + '"][data-attendance-id="' + CSS.escape(id) + '"]')?.focus({ preventScroll: true });
  const name = item.name || "Cliente";
  setStatus(next === "came" ? name + ": marcado que veio." : next === "no_show" ? name + ": marcado que não veio. Não conta como visita." : name + ": marcação desfeita.", false);
}
// Nome do cliente na lista: toque abre o cadastro dele (ou um cadastro novo já preenchido).
function customerButton(item, name, guestIndex = null) {
  return '<button class="customer-link" type="button" data-open-customer="' + escapeHtml(item.id) + '"' + (guestIndex === null ? '' : ' data-guest-index="' + guestIndex + '"') +
    ' aria-label="Abrir cadastro de ' + escapeHtml(name) + '" title="Abrir cadastro do cliente">' + escapeHtml(name) + '</button>';
}
// Cadastro salvo a partir da reserva: leva para ela o WhatsApp e o nome que mudaram. A função troca a linha dela na agenda.
async function saveReservationContact(item, { phone, name }) {
  const change = {
    ...(phone && customerKey(item.phone) !== phone ? { phone } : {}),
    ...(name && name !== item.name ? { name } : {})
  };
  if (!Object.keys(change).length) return false;
  await updateDoc(doc(db, "reservations", item.id), { ...change, updatedAt: serverTimestamp(), ...(item.source === "rh_manual" ? { calendarSyncStatus: "pending" } : {}) });
  [item, ...currentReservations.filter(entry => entry.id === item.id), ...pendingSite.filter(entry => entry.id === item.id)].forEach(entry => Object.assign(entry, change));
  forgetCustomers();
  renderReservationData();
  renderPendingSite();
  return true;
}
async function openReservationCustomer(id, guestIndex) {
  const item = findSiteReservation(id);
  if (!item) throw new Error("Reserva não encontrada. Atualize a lista.");
  let contact, onSave;
  if (guestIndex === undefined) {
    contact = { name: item.name || "", phone: onlyDigitsPhone(item.phone) || phoneInText(item.note || item.description) };
    if (item.source === "rh_manual" || item.source === "site") onSave = change => saveReservationContact(item, change);
  } else {
    const guest = agendaGuests(item)[Number(guestIndex)];
    if (!guest) throw new Error("Não foi possível identificar este grupo.");
    contact = { name: guest.name, phone: guest.phone };
    // Quem estava sem telefone: o número do cadastro também fica na reserva. O nome é o da linha no Google e não muda.
    if (!guest.phone) onSave = async ({ phone }) => {
      if (guest.phone === phone) return false;
      await saveGuestInfo(guest, { phone }, { phone });
      guest.phone = phone;
      return true;
    };
  }
  await setReservationView("customers", {
    ...contact, onSave, beforeNotice: askedBeforeNotice(item),
    onBack: () => {
      setReservationView("daily");
      const selector = '[data-open-customer="' + CSS.escape(id) + '"]' + (guestIndex === undefined ? '' : '[data-guest-index="' + guestIndex + '"]');
      const link = document.querySelector("#reservationDailyView " + selector) || document.querySelector(selector);
      link?.scrollIntoView({ block: "center" });
      link?.focus({ preventScroll: true });
    }
  });
  document.getElementById("reservationCustomersView").scrollIntoView({ block: "start" });
}
function siteReservationRow(item, cancelled, badge, showDate, isToday, peopleControl = "", tableControl = "") {
  const phone = formatPhoneBR(item.phone);
  const pending = !cancelled && item.status !== "confirmed";
  const state = cancelled ? '' : pending ? '<span class="rv-site-state pending">A confirmar</span>' : '<span class="rv-site-state ok">✓ Confirmada</span>';
  // Pedido a confirmar: recusar. Reserva já confirmada: cancelar. Os dois liberam os lugares e abrem a mensagem certa.
  const actions = cancelled ? '' : '<div class="reservation-row-actions rv-site-actions">' +
    (pending ? '<a class="btn btn-dark btn-small rv-whats" href="' + escapeHtml(confirmationLink(item, holdAnswer(publicConfig))) + '" target="_blank" rel="noopener">💬 Confirmar no WhatsApp</a>' +
      '<button class="btn btn-outline btn-small" type="button" data-confirm-site-reservation="' + escapeHtml(item.id) + '">✓ Marcar confirmada</button>' +
      '<button class="btn btn-outline btn-small" type="button" data-suggest-site-date="' + escapeHtml(item.id) + '">↗ Sugerir outra data</button>' +
      '<button class="btn btn-outline btn-small" type="button" data-reject-site-reservation="' + escapeHtml(item.id) + '">Recusar pedido</button>'
      : (isToday ? reminderButton(item) : '') +
      '<button class="btn btn-outline btn-small" type="button" data-cancel-site-reservation="' + escapeHtml(item.id) + '">Cancelar reserva</button>') +
    '<button class="btn btn-outline btn-small reservation-delete-button" type="button" data-delete-reservation="' + escapeHtml(item.id) + '" title="Excluir reserva">🗑 Excluir</button></div>';
  return '<article class="reservation-row' + (pending ? ' rv-site-pending' : '') + '" data-reservation-row="' + escapeHtml(item.id) + '">' +
    '<div class="reservation-row-main"><div>' + customerButton(item, item.name || "Reserva") + ' ' + state + '<small>🌐 Site · ' + (showDate ? escapeHtml(formatDateBR(item.date)) + ' · ' : '') + (item.time ? escapeHtml(item.time) : '<span style="white-space:nowrap">Chegada ' + ARRIVAL_WINDOW_SHORT + '</span>') + (phone ? ' · <a href="' + escapeHtml(whatsappLink(item.phone)) + '" target="_blank" rel="noopener">' + escapeHtml(phone) + '</a>' : '') + '</small>' +
    (item.note ? '<small>' + escapeHtml(item.note) + '</small>' : '') +
    (item.accessibilityNeeded ? '<div class="rv-accessibility-note">♿ <b>Acessibilidade — preparar salão</b>' + (item.accessibilityNotes ? '<small>' + escapeHtml(item.accessibilityNotes) + '</small>' : '') + '</div>' : '') +
    (item.googleEventId ? '<small class="rv-agenda-ok">📅 Na agenda</small>' : item.calendarError ? '<small class="rv-agenda-err">⚠ Não foi para a agenda</small>' : '') + '</div>' + badge + '</div>' +
    peopleControl + tableControl + attendanceControl(item) + actions + '</article>';
}
function findSiteReservation(id) {
  return currentReservations.find(r => r.id === id) || pendingSite.find(r => r.id === id);
}
// Todos os pedidos do site ainda sem confirmação, de hoje em diante (qualquer data).
async function loadPendingSite() {
  const pendingQuery = query(collection(db, "reservations"), where("source", "==", "site"), where("status", "==", "pending"));
  if (pendingSiteUnsubscribe) return;
  pendingSiteUnsubscribe = onSnapshot(pendingQuery, snap => {
    const today = todayInSaoPaulo();
    const next = snap.docs.map(item => ({ id: item.id, ...item.data() }))
      .filter(item => item.date >= today)
      .sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
    const previousIds = new Set(pendingSite.map(item => item.id));
    const arrived = pendingSiteInitialized ? next.filter(item => !previousIds.has(item.id)) : [];
    pendingSiteInitialized = true;
    pendingSite = next;
    renderPendingSite();
    if (arrived.length) {
      setStatus(arrived.length === 1 ? "Nova solicitação de reserva recebida pelo site." : arrived.length + " novas solicitações de reserva recebidas pelo site.", false);
      try { if (typeof playPlim === "function") playPlim(); } catch (error) {}
    }
  }, error => {
    console.error("RH Città — atualização em tempo real das reservas:", error);
    setStatus("Não foi possível acompanhar novas reservas em tempo real. Atualize a página.", true);
  });
}
function renderPendingSite() {
  const host = document.getElementById("sitePendingPanel");
  if (!host) return;
  host.hidden = false;
  host.innerHTML = '<div class="eyebrow">PEDIDOS DO SITE</div><h2>📩 ' + pendingSite.length + ' a confirmar pelo WhatsApp</h2>' +
    '<p class="muted">A lista atualiza automaticamente. Para receber avisos mesmo com o RH fechado, ative as notificações neste aparelho.</p>' +
    '<div class="reservation-push-actions"><button class="btn btn-outline btn-small" type="button" id="reservationPushToggle">Ativar avisos neste celular</button><span id="reservationPushStatus" class="muted" role="status"></span></div>' +
    pendingSite.map(item => { const tableControl = '<div class="reservation-table-control"><span>🪑 Mesa: <b>' + (item.tableNumber ? escapeHtml(item.tableNumber) : "A definir") + '</b></span><button class="btn btn-outline btn-small" type="button" data-edit-table="' + escapeHtml(item.id) + '">Definir mesa</button></div>'; return siteReservationRow(item, false, '<span class="reservation-people">' + item.people + ' pessoas</span>', true, false, "", tableControl); }).join("");
  const pushButton = document.getElementById("reservationPushToggle");
  const pushStatus = document.getElementById("reservationPushStatus");
  if (pushButton && auth.currentUser) {
    pushButton.textContent = adminPushEnabled(auth.currentUser.uid) ? "Desativar avisos neste celular" : "Ativar avisos neste celular";
    pushButton.addEventListener("click", async () => {
      pushButton.disabled = true;
      try {
        if (adminPushEnabled(auth.currentUser.uid)) {
          await disableAdminPush(auth.currentUser.uid);
          pushStatus.textContent = "Avisos desativados neste aparelho.";
        } else {
          await enableAdminPush(auth.currentUser.uid);
          pushStatus.textContent = "Avisos ativados! Você receberá novas reservas mesmo com o RH fechado.";
        }
        pushButton.textContent = adminPushEnabled(auth.currentUser.uid) ? "Desativar avisos neste celular" : "Ativar avisos neste celular";
      } catch (error) {
        pushStatus.textContent = error.message || "Não foi possível configurar os avisos.";
      } finally { pushButton.disabled = false; }
    });
  }
}
async function confirmSiteReservation(id) {
  await updateDoc(doc(db, "reservations", id), { status: "confirmed", confirmedAt: serverTimestamp(), updatedAt: serverTimestamp() });
  await Promise.all([loadSavedData(), loadPendingSite()]);
  setStatus("Reserva marcada como confirmada.", false);
}
// Recusa (pedido a confirmar) ou cancela (reserva confirmada) e devolve os lugares para a página pública.
// Continua gravando status "cancelled" (a agenda, a lotação, a equipe e a visão mensal já tratam esse status);
// rejectedAt / cancelledAt só registram qual dos dois aconteceu.
async function closeSiteReservation(id, mode) {
  const item = findSiteReservation(id);
  if (!item) return;
  const reject = mode === "reject";
  const who = (item.name || "cliente") + " (" + item.people + (Number(item.people) === 1 ? " pessoa" : " pessoas") + ", " + formatDateBR(item.date) + ")";
  const question = reject
    ? "Recusar o pedido de " + who + "? Os lugares voltam a ficar livres no site. Depois você manda a mensagem pelo WhatsApp."
    : "Cancelar a reserva confirmada de " + who + "? Os lugares voltam a ficar livres no site. Depois você avisa o cliente pelo WhatsApp.";
  if (!confirm(question)) return;
  let changed = false;
  await runTransaction(db, async tx => {
    changed = false; // o Firestore pode repetir a transação: vale só a última tentativa
    const ref = doc(db, "reservations", id);
    const countRef = doc(db, "reservation_counts", item.date);
    const [snap, countSnap] = await Promise.all([tx.get(ref), tx.get(countRef)]);
    if (!snap.exists() || snap.data().status === "cancelled") return;
    const current = countSnap.exists() ? Number(countSnap.data().people) || 0 : 0;
    tx.update(ref, { status: "cancelled", [reject ? "rejectedAt" : "cancelledAt"]: serverTimestamp(), updatedAt: serverTimestamp() });
    tx.set(countRef, { date: item.date, people: Math.max(0, current - (Number(snap.data().people) || 0)), lastReservationId: id });
    changed = true;
  });
  await Promise.all([loadSavedData(), loadPendingSite()]);
  if (!changed) { setStatus("Esta reserva já estava cancelada.", false); return; }
  const done = reject ? "Pedido recusado. Os lugares voltaram para o site." : "Reserva cancelada. Os lugares voltaram para o site.";
  setStatus(done, false);
  // O WhatsApp abre por um link tocado pela pessoa (abrir sozinho depois da gravação é bloqueado no celular).
  if (item.phone) showWhatsAppFollowUp(done, messageLink(item.phone, reject ? rejectionMessage(item) : cancellationMessage(item)), reject ? "💬 Enviar recusa no WhatsApp" : "💬 Avisar cancelamento no WhatsApp");
}
function showWhatsAppFollowUp(text, href, label) {
  document.getElementById("rvFollowUp")?.remove();
  const box = document.createElement("div");
  box.id = "rvFollowUp";
  box.className = "rv-follow-up";
  box.setAttribute("role", "status");
  box.innerHTML = '<p>' + escapeHtml(text) + '</p><div><a class="btn btn-small rv-whats" href="' + escapeHtml(href) + '" target="_blank" rel="noopener">' + escapeHtml(label) + '</a>' +
    '<button type="button" class="text-button" aria-label="Fechar aviso">Fechar</button></div>';
  box.addEventListener("click", event => { if (event.target.closest("a, button")) box.remove(); });
  document.body.appendChild(box);
}

async function loadPublicConfig() {
  const snap = await getDoc(doc(db, "reservation_public", "config"));
  publicConfig = normalizeConfig(snap.exists() ? snap.data() : null);
  if (!snap.exists()) publicConfig.faq = DEFAULT_FAQ.map(({ q, a }) => ({ q, a }));
  return publicConfig;
}
function faqHint(question) {
  const found = DEFAULT_FAQ.find(item => item.q === question);
  return found ? found.hint : "Resposta para o cliente";
}
function publicFaqRow(item, index) {
  return '<div class="rv-admin-faq" data-faq-row="' + index + '"><input data-faq-q maxlength="120" value="' + escapeHtml(item.q) + '" placeholder="Pergunta">' +
    '<textarea data-faq-a maxlength="600" rows="2" placeholder="' + escapeHtml(faqHint(item.q)) + '">' + escapeHtml(item.a) + '</textarea>' +
    '<button type="button" class="text-button" data-faq-remove>Remover</button></div>';
}
function renderPublicPanel() {
  const host = document.getElementById("publicReservationPanel");
  if (!host) return;
  const c = publicConfig;
  const pending = c.faq.filter(item => !item.a).length;
  host.innerHTML = '<summary><span>🌐 Página de reservas dos clientes</span><b class="rv-admin-state ' + (c.open && c.maxPeoplePerNight ? 'on' : 'off') + '">' + (c.open && c.maxPeoplePerNight ? 'Aberta' : 'Fechada') + '</b></summary>' +
    '<div class="rv-admin-body">' +
    '<div class="rv-admin-link"><a href="' + PUBLIC_RESERVATION_URL + '" target="_blank" rel="noopener">' + PUBLIC_RESERVATION_URL.replace("https://", "") + '</a><button type="button" class="btn btn-outline btn-small" data-copy-text="' + escapeHtml(PUBLIC_RESERVATION_URL) + '">Copiar link</button></div>' +
    (pending ? '<p class="rv-admin-warn">' + pending + ' dúvida(s) sem resposta. Sem resposta, a pergunta não aparece para o cliente.</p>' : '') +
    '<label class="rv-admin-toggle"><input type="checkbox" id="rvAdminOpen"' + (c.open ? ' checked' : '') + '> Receber reservas pelo site</label>' +
    '<div class="rv-admin-grid"><label>Lotação por noite (site + agenda)<input id="rvAdminCap" type="number" min="0" max="1000" value="' + (c.maxPeoplePerNight || "") + '" placeholder="Ex.: 60"></label>' +
    '<label>Máximo por reserva<input id="rvAdminMaxRes" type="number" min="1" max="100" value="' + c.maxPeoplePerReservation + '"></label>' +
    '<label>Reservas até quantos dias à frente<input id="rvAdminDays" type="number" min="1" max="180" value="' + c.daysAhead + '"></label>' +
    '<p class="wide muted rv-admin-arrival">Sem horário marcado: a página avisa que o cliente pode chegar ' + escapeHtml(ARRIVAL_WINDOW) + '.</p></div>' +
    '<div class="rv-admin-days"><span>Dias da semana fechados (sem reserva)</span><div>' + WEEKDAYS.map((label, day) =>
      '<label><input type="checkbox" data-closed-day="' + day + '"' + (c.closedWeekdays.includes(day) ? ' checked' : '') + '> ' + label + '</label>').join("") + '</div><small class="muted">Para fechar só uma data (ex.: Natal), abra o dia na Visão mensal e toque em “Marcar sem expediente”.</small></div>' +
    '<div class="rv-admin-faqs"><span>Dúvidas frequentes (aparecem recolhidas na página)</span><div id="rvAdminFaqList">' + c.faq.map(publicFaqRow).join("") + '</div>' +
    '<button type="button" class="text-button" id="rvAdminAddFaq">+ Adicionar pergunta</button></div>' +
    '<div class="rv-admin-actions"><button type="button" class="btn btn-dark" id="rvAdminSave">Salvar página</button><span id="rvAdminStatus" class="muted" role="status"></span></div>' +
    '<details class="rv-admin-whats"><summary>Texto para a resposta automática do WhatsApp</summary><pre>' + escapeHtml(autoReplyText()) + '</pre>' +
    '<button type="button" class="btn btn-outline btn-small" data-copy-text="' + escapeHtml(autoReplyText()) + '">Copiar texto</button></details>' +
    '</div>';
}
async function savePublicConfig() {
  const status = document.getElementById("rvAdminStatus");
  const cap = Number(document.getElementById("rvAdminCap").value || 0);
  const maxRes = Number(document.getElementById("rvAdminMaxRes").value);
  const days = Number(document.getElementById("rvAdminDays").value);
  const times = publicConfig.times; // sem horário marcado: mantém a lista antiga só para pedidos já existentes
  const open = document.getElementById("rvAdminOpen").checked;
  const closed = [...document.querySelectorAll("[data-closed-day]:checked")].map(input => Number(input.dataset.closedDay));
  const faq = [...document.querySelectorAll("[data-faq-row]")].map(row => ({
    q: row.querySelector("[data-faq-q]").value.trim().slice(0, 120),
    a: row.querySelector("[data-faq-a]").value.trim().slice(0, 600)
  })).filter(item => item.q);
  const problem = !Number.isInteger(cap) || cap < 0 || cap > 1000 ? "Lotação deve ser de 0 a 1.000 pessoas."
    : !Number.isInteger(maxRes) || maxRes < 1 || maxRes > 100 ? "Máximo por reserva deve ser de 1 a 100."
    : !Number.isInteger(days) || days < 1 || days > 180 ? "Dias à frente deve ser de 1 a 180."
    : open && !cap ? "Informe a lotação por noite para abrir a página."
    : "";
  if (problem) { status.textContent = problem; status.className = "form-error"; return; }
  await setDoc(doc(db, "reservation_public", "config"), {
    open, maxPeoplePerNight: cap, maxPeoplePerReservation: maxRes, daysAhead: days, times, closedWeekdays: closed, faq,
    updatedAt: serverTimestamp(), updatedBy: auth.currentUser.uid
  }, { merge: true }); // merge: preserva os dias sem expediente (closedDates), marcados no calendário
  await loadPublicConfig();
  renderPublicPanel();
  document.getElementById("publicReservationPanel").open = true;
  const after = document.getElementById("rvAdminStatus");
  after.textContent = "Salvo. A página já mostra as mudanças.";
  after.className = "muted is-success";
  renderReservationData();
}
function bindPublicPanel() {
  const host = document.getElementById("publicReservationPanel");
  host.addEventListener("click", async event => {
    const copy = event.target.closest("[data-copy-text]");
    if (copy) {
      const text = copy.dataset.copyText;
      try { await navigator.clipboard.writeText(text); const old = copy.textContent; copy.textContent = "Copiado!"; setTimeout(() => { copy.textContent = old; }, 2000); }
      catch (error) { prompt("Copie:", text); }
      return;
    }
    if (event.target.closest("[data-faq-remove]")) { event.target.closest("[data-faq-row]").remove(); return; }
    if (event.target.id === "rvAdminAddFaq") {
      const list = document.getElementById("rvAdminFaqList");
      list.insertAdjacentHTML("beforeend", publicFaqRow({ q: "", a: "" }, list.children.length + 1));
      list.lastElementChild.querySelector("[data-faq-q]").focus();
      return;
    }
    if (event.target.id === "rvAdminSave") {
      event.target.disabled = true;
      try { await savePublicConfig(); }
      catch (error) { console.error(error); const s = document.getElementById("rvAdminStatus"); s.textContent = "Não foi possível salvar: " + error.message; s.className = "form-error"; }
      finally { const b = document.getElementById("rvAdminSave"); if (b) b.disabled = false; }
    }
  });
}

function isValidManualDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
async function createRhReservation() {
  const date = document.getElementById("rhReservationDate").value;
  const time = "";
  const name = document.getElementById("rhReservationName").value.trim();
  const phone = document.getElementById("rhReservationPhone").value.trim();
  const people = Number(document.getElementById("rhReservationPeople").value);
  const note = document.getElementById("rhReservationNote").value.trim();
  const accessibilityNeeded = document.getElementById("rhReservationAccessibility").checked;
  const accessibilityNotes = accessibilityNeeded ? document.getElementById("rhReservationAccessibilityNotes").value.trim().slice(0, 200) : "";
  const tableNumber = document.getElementById("rhReservationTable").value.trim().slice(0, 20);
  if (!isValidManualDate(date)
      || name.length < 2 || !Number.isInteger(people) || people < 1 || people > 300) {
    setStatus("Preencha data, nome e uma quantidade de 1 a 300 pessoas.", true); return;
  }
  if (isClosedDate(publicConfig.closedDates, date) && !confirm(formatDateBR(date) + " está marcado como sem expediente. Salvar a reserva mesmo assim?")) return;
  const ref = doc(collection(db, "reservations"));
  await setDoc(ref, { source:"rh_manual", date, time, name, phone, people, note, description:note, accessibilityNeeded, accessibilityNotes, tableNumber, status:"confirmed",
    calendarSyncStatus:"pending", createdAt:serverTimestamp(), updatedAt:serverTimestamp(), createdBy:auth.currentUser.uid });
  document.getElementById("rhReservationForm").reset();
  forgetCustomers();
  document.getElementById("rhReservationDate").value = currentDate;
  await loadSavedData(); await loadMonthlyData();
  setStatus("Reserva salva no RH. Sincronização com o Google Calendar iniciada.", false);
}
async function editRhReservation(id) {
  const item=currentReservations.find(r=>r.id===id); if(!item || item.source!=="rh_manual") return;
  const name=prompt("Nome da reserva:",item.name||""); if(name===null)return;
  const date=prompt("Data (AAAA-MM-DD):",item.date||currentDate); if(date===null)return;
  const time="";
  const phone=prompt("WhatsApp (opcional):",item.phone||""); if(phone===null)return;
  const note=prompt("Observações:",item.note||""); if(note===null)return;
  const people=Number(prompt("Quantidade de pessoas:",String(item.people||1)));
  const tableNumber=prompt("Mesa (opcional):",item.tableNumber||""); if(tableNumber===null)return;
  const accessibilityAnswer=prompt("Precisa preparar acessibilidade? (sim/não):",item.accessibilityNeeded?"sim":"não"); if(accessibilityAnswer===null)return;
  const accessibilityNeeded=/^(sim|s|1|true)$/i.test(accessibilityAnswer.trim());
  const accessibilityNotes=accessibilityNeeded?prompt("Como preparar o salão? (opcional, até 200 caracteres):",item.accessibilityNotes||""): "";
  if(accessibilityNotes===null)return;
  if(name.trim().length<2 || !isValidManualDate(date) || !Number.isInteger(people) || people<1 || people>300) {
    setStatus("Dados inválidos. A reserva não foi alterada.",true); return;
  }
  await updateDoc(doc(db,"reservations",id),{name:name.trim(),date,time,phone:phone.trim(),note:note.trim(),description:note.trim(),people,accessibilityNeeded,accessibilityNotes:String(accessibilityNotes).trim().slice(0,200),tableNumber:String(tableNumber).trim().slice(0,20),...(date!==item.date?{attendance:deleteField()}:{}),updatedAt:serverTimestamp(),calendarSyncStatus:"pending"});
  await loadSavedData(); await loadMonthlyData();
  setStatus("Reserva atualizada no RH. A agenda Google será atualizada automaticamente.",false);
}
async function editReservationTable(id) {
  const item=findSiteReservation(id)||currentReservations.find(reservation=>reservation.id===id);
  if(!item)throw new Error("Reserva não encontrada. Atualize a lista.");
  const tableNumber=prompt("Número ou identificação da mesa (deixe vazio para definir depois):",item.tableNumber||"");
  if(tableNumber===null)return;
  await updateDoc(doc(db,"reservations",id),{tableNumber:String(tableNumber).trim().slice(0,20),updatedAt:serverTimestamp()});
  await loadSavedData();
  setStatus("Mesa da reserva atualizada. A equipe verá a alteração automaticamente e o Google Agenda será atualizado.",false);
}

async function cancelRhReservation(id) {
  const item=currentReservations.find(r=>r.id===id); if(!item || item.source!=="rh_manual")return;
  if(!confirm("Cancelar a reserva de "+item.name+"? Somente a linha dela será removida do evento RESERVAS na agenda Google."))return;
  await updateDoc(doc(db,"reservations",id),{status:"cancelled",updatedAt:serverTimestamp(),calendarSyncStatus:"pending"});
  await loadSavedData(); await loadMonthlyData();
  setStatus("Reserva cancelada no RH. A linha dela será removida do evento RESERVAS.",false);
}
async function retryRhReservationSync(id, button) {
  const originalText = button?.textContent || "Tentar sincronizar";
  if (button) {
    button.disabled = true;
    button.textContent = "Solicitando...";
  }
  try {
    await updateDoc(doc(db,"reservations",id),{
      calendarRetryAt:serverTimestamp(),
      calendarSyncStatus:"pending",
      updatedAt:serverTimestamp()
    });
    setStatus("Nova tentativa solicitada. A agenda será atualizada automaticamente.",false);
  } finally {
    // A Cloud Function trabalha em segundo plano; liberar o botão após gravar
    // o pedido permite solicitar outra tentativa se a sincronização falhar.
    if (button) {
      button.disabled = false;
      button.textContent = originalText;
    }
  }
}

async function deleteReservation(id) {
  const item = findSiteReservation(id) || currentReservations.find(reservation => reservation.id === id);
  if (!item) throw new Error("Reserva não encontrada. Atualize a lista.");
  const fromCalendar = !isFunctionSynced(item);
  if (!confirm(fromCalendar
    ? "Ocultar \"" + (item.name || "Reserva") + "\" no RH? O Google Agenda não muda. Para apagar da agenda, use Remover em cada nome ou apague no Google."
    : "Excluir a reserva de " + (item.name || "cliente") + "? A linha será removida da descrição do evento RESERVAS no Google Agenda.")) return;

  if (item.source === "site" && item.date) {
    await runTransaction(db, async tx => {
      const ref = doc(db, "reservations", id);
      const countRef = doc(db, "reservation_counts", item.date);
      const [snap, countSnap] = await Promise.all([tx.get(ref), tx.get(countRef)]);
      if (!snap.exists()) return;
      const current = countSnap.exists() ? Number(countSnap.data().people) || 0 : 0;
      const previous = parsePeopleCount(snap.data().people) || 0;
      tx.update(ref, { status: "cancelled", calendarSyncStatus: "pending", updatedAt: serverTimestamp() });
      tx.set(countRef, { date: item.date, people: Math.max(0, current - previous), lastReservationId: id }, { merge: true });
    });
  } else {
    await updateDoc(doc(db, "reservations", id), {
      status: "cancelled", updatedAt: serverTimestamp(), calendarSyncStatus: "pending"
    });
  }
  await Promise.all([loadSavedData(), loadPendingSite(), loadMonthlyData()]);
  setStatus(fromCalendar ? "Ocultada no RH. O Google Agenda não foi alterado." : "Reserva cancelada. Somente a linha dela será removida do evento RESERVAS.", false);
}
// Remove do evento RESERVAS a linha de um grupo digitado pela equipe (reservas vindas da agenda).
async function removeReservationGuest(id, guestIndex) {
  const item = currentReservations.find(reservation => reservation.id === id);
  if (!item || !item.googleEventId || isFunctionSynced(item)) throw new Error("Reserva não encontrada. Atualize a lista.");
  const guests = parseReservationGuests(withoutTotalLine(item.description));
  const guest = guests[guestIndex];
  if (!guest || !Number.isInteger(guest.people)) throw new Error("Não foi possível identificar este grupo.");
  if (!confirm("Remover " + (guest.name || "este grupo") + " - " + guest.people + " pessoas do evento RESERVAS no Google Agenda? As outras linhas ficam como estão.")) return;
  const occurrence = guests.slice(0, guestIndex).filter(entry => entry.name === guest.name && entry.people === guest.people && (entry.note || "") === (guest.note || "")).length;
  const result = await patchManualPart(item, clean => removeManualGuestLine(clean, guest, occurrence));
  const event = { ...result.fresh, description: result.updated && result.updated.description != null ? result.updated.description : mergeManualDescription(result.manualText, result.fresh) };
  const people = manualPeople(event);
  const guestTables = Array.isArray(item.guestTables) ? item.guestTables.filter((_, index) => index !== guestIndex) : [];
  const nothingLeft = !result.manualText.trim();
  await updateDoc(doc(db, "reservations", id), {
    description: result.manualText, people: Number.isFinite(Number(people)) && people !== null ? Number(people) : null,
    peopleParsed: people, peopleOverride: false, guestTables, onlyRhLines: onlyRhLines(event),
    ...(nothingLeft ? { status: "cancelled" } : {}),
    sourceUpdatedAt: (result.updated && result.updated.updated) || null, updatedAt: serverTimestamp()
  });
  await Promise.all([loadSavedData(), loadMonthlyData()]);
  setStatus((guest.name || "Grupo") + " removido do evento RESERVAS no Google Agenda.", false);
}
async function editReservationGuest(id, guestIndex) {
  const item = currentReservations.find(reservation => reservation.id === id);
  if (!item) throw new Error("Reserva não encontrada. Atualize a lista.");
  if (isFunctionSynced(item)) throw new Error("Use o ✎ da reserva para mudar a quantidade.");
  const guests = parseReservationGuests(withoutTotalLine(item.description));
  const guest = guests[guestIndex];
  if (!guest || !Number.isInteger(guest.people)) throw new Error("Não foi possível identificar este grupo.");
  const valueText = prompt("Quantidade de pessoas para " + (guest.name || "este grupo") + ":", String(guest.people));
  if (valueText === null) return;
  const value = Number(valueText);
  if (!Number.isInteger(value) || value < 1 || value > 300) {
    setStatus("Informe uma quantidade válida de 1 a 300 pessoas.", true);
    return;
  }
  guests[guestIndex] = { ...guest, people: value };
  const total = guests.reduce((sum, entry) => sum + (Number.isInteger(entry.people) ? entry.people : 0), 0);
  let description = guests.map(entry => {
    if (!Number.isInteger(entry.people)) return entry.name || "";
    return (entry.name ? entry.name + " - " : "") + entry.people + " pessoas" + (entry.note ? " (" + entry.note + ")" : "");
  }).filter(Boolean).join("\n");
  if (item.googleEventId) {
    // Monta a partir do evento atual (não da cópia salva) e confere se o grupo ainda é o mesmo.
    const result = await patchManualPart(item, clean => {
      const fresh = parseReservationGuests(clean);
      const same = fresh.length === guests.length && fresh[guestIndex] && fresh[guestIndex].name === guest.name;
      if (!same) throw new Error("A agenda mudou desde a última importação. Toque em Importar e tente de novo.");
      return description;
    });
    description = result.manualText;
  }
  const guestTables = guests.map((entry, index) => ({
    name: entry.name, people: entry.people, note: entry.note,
    tableNumber: String(item.guestTables?.[index]?.tableNumber || "").trim().slice(0, 20)
  }));
  await updateDoc(doc(db, "reservations", id), {
    description, people: total, peopleOverride: true, guestTables, updatedAt: serverTimestamp()
  });
  await Promise.all([loadSavedData(), loadMonthlyData()]);
  setStatus("Quantidade de " + (guest.name || "grupo") + " atualizada. Total da reserva: " + total + " pessoas.", false);
}
async function editReservationGuestTable(id, guestIndex) {
  const item = currentReservations.find(reservation => reservation.id === id);
  if (!item) throw new Error("Reserva não encontrada. Atualize a lista.");
  const guests = parseReservationGuests(withoutTotalLine(item.description));
  const guest = guests[guestIndex];
  if (!guest) throw new Error("Não foi possível identificar este grupo.");
  const current = String(item.guestTables?.[guestIndex]?.tableNumber || (guests.length === 1 ? item.tableNumber : "") || "");
  const tableNumber = prompt("Mesa para " + (guest.name || "este grupo") + ":", current);
  if (tableNumber === null) return;
  const guestTables = guests.map((entry, index) => ({
    name: entry.name, people: entry.people, note: entry.note,
    tableNumber: String(index === guestIndex ? tableNumber : item.guestTables?.[index]?.tableNumber || "").trim().slice(0, 20)
  }));
  await updateDoc(doc(db, "reservations", id), { guestTables, updatedAt: serverTimestamp() });
  await loadSavedData();
  setStatus("Mesa do grupo " + (guest.name || "") + " atualizada. A equipe verá a alteração no aplicativo.", false);
}
async function saveReservationCount(id) {
  const input = document.querySelector('[data-people-input="' + CSS.escape(id) + '"]');
  const value = parsePeopleCount(input ? input.value : null);
  if (value === null) {
    setStatus("Informe uma quantidade válida de 1 a 300 pessoas para esta reserva.", true);
    return;
  }
  const reservationRef = doc(db, "reservations", id);
  const current = currentReservations.find(item => item.id === id);
  if (current && current.googleEventId) await updateGoogleReservationPeople(current, value);
  await runTransaction(db, async tx => {
    const reservationSnap = await tx.get(reservationRef);
    if (!reservationSnap.exists()) throw new Error("Esta reserva não existe mais. Atualize a lista.");
    const reservation = reservationSnap.data();
    const previous = parsePeopleCount(reservation.people) || 0;
    let countRef = null, countSnap = null, total = 0;
    if (reservation.source === "site" && reservation.date) {
      countRef = doc(db, "reservation_counts", reservation.date);
      countSnap = await tx.get(countRef);
      total = countSnap.exists() ? Number(countSnap.data().people) || 0 : 0;
    }
    tx.update(reservationRef, { people: value, peopleOverride: true, updatedAt: serverTimestamp() });
    // Reservas do site também ocupam a lotação pública; mantém o contador diário consistente.
    if (countRef) tx.set(countRef, {
      date: reservation.date,
      people: adjustedSiteReservationCount(total, previous, value),
      lastReservationId: id
    }, { merge: true });
  });
  await loadSavedData();
  await loadMonthlyData();
  setStatus("Quantidade atualizada. Totais e previsão recalculados" + (current && current.googleEventId ? ", e evento atualizado no Google Calendar." : "."), false);
}
async function saveWalkIns() {
  const input = document.getElementById("walkInEstimate");
  const value = Number(input && input.value);
  if (!Number.isInteger(value) || value < 0 || value > 1000) {
    setStatus("Informe uma estimativa válida de 0 a 1.000 clientes.", true);
    return;
  }
  await setDoc(doc(db, "reservation_day_settings", currentDate), {
    date: currentDate, walkIns: value, updatedAt: serverTimestamp(), updatedBy: auth.currentUser.uid
  }, { merge: true });
  daySettings.walkIns = value;
  renderReservationData();
  setStatus("Estimativa de clientes sem reserva salva.", false);
}
export async function renderReservationsPage(container) {
  container.innerHTML = '<div class="welcome-row"><div><div class="eyebrow">PLANEJAMENTO OPERACIONAL</div><h1>Reservas</h1><p class="muted">Cadastre reservas no RH, sincronize com o Google Calendar e estime a equipe necessária.</p></div><span class="demo-tag">ACESSO ADMINISTRATIVO</span></div>' +
    '<section class="panel reservation-manual-panel"><div class="panel-heading"><div><div class="eyebrow">CADASTRO PELO RH</div><h2>Nova reserva</h2><p class="muted">A reserva será salva no RH e enviada automaticamente à agenda Google.</p></div></div><form id="rhReservationForm" class="reservation-manual-form"><label>Data<input id="rhReservationDate" type="date" required></label><label>Nome<input id="rhReservationName" maxlength="80" required placeholder="Nome do cliente"></label><label>WhatsApp (opcional)<input id="rhReservationPhone" type="tel" maxlength="20" placeholder="(19) 99999-9999"></label><label>Quantidade de pessoas<input id="rhReservationPeople" type="number" min="1" max="300" required></label><label>Mesa (opcional)<input id="rhReservationTable" maxlength="20" placeholder="Ex.: 4 ou varanda"></label><label class="wide">Observações<input id="rhReservationNote" maxlength="300" placeholder="Aniversário, preferência de mesa..."></label><label class="wide"><span><input id="rhReservationAccessibility" type="checkbox"> ♿ Precisamos preparar acessibilidade para alguém do grupo</span></label><label class="wide">Como preparar o salão? (opcional)<input id="rhReservationAccessibilityNotes" maxlength="200" placeholder="Ex.: espaço para cadeira de rodas e circulação livre"></label><button class="btn btn-dark" type="submit">Salvar reserva e enviar à agenda</button></form></section>' +
    '<section class="panel rv-site-pending-panel" id="sitePendingPanel" hidden></section>' +
    '<details class="panel rv-admin" id="publicReservationPanel"><summary>🌐 Página de reservas dos clientes</summary></details>' +
    '<div class="panel reservation-connect-panel"><div><div class="eyebrow">IMPORTAR RESERVAS DO GOOGLE CALENDAR</div><h2>Agenda de reservas</h2><p class="muted">Importe eventos digitados diretamente na agenda adegacitta@gmail.com. Reservas cadastradas pelo RH são enviadas e atualizadas automaticamente pela integração do Firebase.</p></div><div class="reservation-connect-actions"><label>Data de operação<input id="reservationDate" type="date"></label><button class="btn btn-outline" id="connectReservations" type="button">Conectar agenda</button><button class="btn btn-dark" id="syncReservations" type="button">Importar / atualizar reservas</button></div><p class="calendar-sync-status" id="reservationSyncStatus" role="status">Conecte sua agenda para importar as reservas. O acesso será somente de leitura.</p></div>' +
    '<div class="reservation-view-switch"><button type="button" class="btn btn-outline active" id="showDailyReservations">Visão diária</button><button type="button" class="btn btn-outline" id="showMonthlyReservations">Visão mensal</button><button type="button" class="btn btn-outline" id="showCustomers">Clientes</button></div>' +
    '<section id="reservationCustomersView" hidden></section>' +
    '<section id="reservationDailyView">' +
    '<div id="reservationClosedDay" aria-live="polite"></div>' +
    '<div class="stats-grid" id="reservationStats"><article class="stat-card"><div class="stat-top"><span>Reservas no dia</span></div><strong>—</strong></article></div>' +
    '<div class="panel"><div class="panel-heading"><div><div class="eyebrow">LISTA DO DIA</div><h2>Reservas do dia</h2></div></div><div id="reservationList"><p class="muted">Carregando...</p></div></div>' +
    '<div class="panel reservation-planning-panel"><div><div class="eyebrow">PREVISÃO DE MOVIMENTO</div><h2>Clientes sem reserva</h2><p class="muted">Informe uma estimativa adicional para clientes que chegam sem reserva. Esse número será somado ao público previsto.</p></div><div class="reservation-walkin-control"><label>Clientes adicionais estimados<input id="walkInEstimate" type="number" min="0" max="1000" step="1" value="0"></label><button class="btn btn-outline" id="saveWalkIns" type="button">Salvar estimativa</button></div><div class="eyebrow">DIMENSIONAMENTO DE FREELANCERS</div><div id="reservationStaffing"><p class="muted">Calculando...</p></div></div></section>' +
    '<section id="reservationMonthlyView" hidden><div class="panel reservation-month-panel"><div class="reservation-month-toolbar"><div><div class="eyebrow">OPERAÇÃO DO MÊS</div><h2 id="reservationMonthLabel">Mês</h2></div><div class="reservation-month-actions"><input id="reservationMonth" type="month"><button class="btn btn-dark" id="syncReservationsMonth" type="button">Importar mês</button></div></div><div class="reservation-month-summary" id="reservationMonthSummary"></div><div class="reservation-month-grid" id="reservationMonthlyCalendar"></div><p class="op-legend" aria-label="Legenda do calendário"><span><b>95</b> pessoas previstas</span><span><b class="op-team-ok">4/4</b> equipe escalada / necessária</span><span><b class="op-team-short">2/9</b> falta gente</span><span>⏳ sem resposta</span><span>✕ não vai</span><span>🚫 indisponível</span><span><b class="op-closed">Fechado</b> sem expediente</span></p><div class="op-detail" id="operationDayDetail" aria-live="polite"></div><p class="muted reservation-month-note">Calendário único da operação: reservas, escala e indisponibilidades no mesmo lugar. Toque em um dia para ver o detalhe. A previsão mensal soma o público estimado de cada dia; não representa pessoas únicas.</p></div></section>';
  currentDate = todayInSaoPaulo();
  currentMonth = currentDate.slice(0, 7);
  const dateInput = document.getElementById("reservationDate");
  const monthInput = document.getElementById("reservationMonth");
  dateInput.value = currentDate;
  monthInput.value = currentMonth;
  document.getElementById("rhReservationDate").value = currentDate;
  document.getElementById("rhReservationForm").addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.currentTarget.querySelector("button[type=submit]");
    button.disabled = true;
    try { await createRhReservation(); }
    catch (error) { console.error(error); setStatus("Não foi possível salvar a reserva: " + error.message, true); }
    finally { button.disabled = false; }
  });
  document.getElementById("connectReservations").addEventListener("click", async () => {
    const button = document.getElementById("connectReservations");
    button.disabled = true;
    try {
      await requestReservationToken();
      setStatus("Agenda conectada. Você pode consultar e atualizar as quantidades das reservas.", false);
      await importReservations();
    } catch (error) {
      setStatus("Não foi possível conectar: " + error.message, true);
    } finally { button.disabled = false; }
  });
  document.getElementById("syncReservations").addEventListener("click", importReservations);
  document.getElementById("showDailyReservations").addEventListener("click", () => setReservationView("daily"));
  document.getElementById("showMonthlyReservations").addEventListener("click", () => setReservationView("monthly"));
  document.getElementById("showCustomers").addEventListener("click", () => setReservationView("customers"));
  forgetCustomers();
  bindCustomerAutofill(document.getElementById("rhReservationName"), document.getElementById("rhReservationPhone"));
  monthInput.addEventListener("change", async () => {
    currentMonth = monthInput.value || todayInSaoPaulo().slice(0, 7);
    await loadMonthlyData();
  });
  document.getElementById("syncReservationsMonth").addEventListener("click", importReservationsForMonth);
  document.getElementById("reservationMonthlyCalendar").addEventListener("click", event => {
    const day = event.target.closest("[data-select-operation-day]");
    if (!day) return;
    selectedOperationDay = day.dataset.selectOperationDay;
    renderMonthlyView();
    const detail = document.getElementById("operationDayDetail");
    if (detail && detail.getBoundingClientRect().top > window.innerHeight - 120) detail.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  closedFormDate = "";
  document.getElementById("reservationClosedDay").addEventListener("click", onClosedDayClick);
  document.getElementById("operationDayDetail").addEventListener("click", onClosedDayClick);
  document.getElementById("operationDayDetail").addEventListener("click", async event => {
    const scale = event.target.closest("[data-open-scale-day]");
    if (scale) {
      if (typeof window.rhCittaOpenScaleForDate === "function") window.rhCittaOpenScaleForDate(scale.dataset.openScaleDay, "", [], scale.dataset.scaleNote || "");
      else setStatus("Não foi possível abrir a escala. Atualize a página e tente novamente.", true);
      return;
    }
    const day = event.target.closest("[data-open-reservation-day]");
    if (!day) return;
    currentDate = day.dataset.openReservationDay;
    dateInput.value = currentDate;
    setReservationView("daily");
    await loadSavedData();
    if (reservationToken) await importReservations();
  });
  dateInput.addEventListener("change", async () => {
    currentDate = dateInput.value || todayInSaoPaulo();
    await loadSavedData();
    if (reservationToken) await importReservations();
  });
  document.getElementById("reservationStaffing").addEventListener("click", async event => {
    // O botão é recriado a cada atualização da lista, por isso o clique é tratado aqui (delegação).
    if (event.target.closest("#scheduleTeamForDate")) {
      if (typeof window.rhCittaOpenScaleForDate === "function") window.rhCittaOpenScaleForDate(currentDate, "", [], scaleNoteForCurrentDay());
      else setStatus("Não foi possível abrir a escala. Atualize a página e tente novamente.", true);
      return;
    }
    const card = event.target.closest("[data-staff-role]");
    if (!card) return;
    const picker = document.getElementById("staffingEmployeePicker");
    const roleKey = card.dataset.staffRole;
    const roleLabel = card.dataset.staffLabel;
    picker.hidden = false;
    picker.innerHTML = '<p class="muted">Carregando a escala do dia...</p>';
    const date = currentDate;
    try {
      // Relê ao abrir: a escala pode ter mudado em outro aparelho.
      const scale = await loadDayScale(date);
      if (date !== currentDate || !picker.isConnected) return;
      if (!scale) throw new Error("confira a internet e tente de novo.");
      dayScale = scale;
      const team = dayTeam(expectedPeople());
      const rows = staffingPickerRows({ employees: scale.employees, team, off: team.off, roleKey });
      const already = rows.filter(row => row.checked).length;
      picker.innerHTML = '<div class="staffing-picker-heading"><div><b>Escolher para ' + escapeHtml(roleLabel) + '</b><small>' + dateLabel(date) + '</small></div><button type="button" class="text-button" id="closeStaffingPicker">Fechar</button></div>' +
        '<p class="muted">' + (already ? already + (already === 1 ? ' pessoa já está' : ' pessoas já estão') + ' na escala neste setor. Marque só quem falta.' : 'Ninguém na escala neste setor ainda.') + '</p>' +
        (rows.length ? '<div class="staffing-picker-list">' + rows.map(staffingPickerRow).join("") + '</div><button type="button" class="btn btn-dark" id="confirmStaffingSelection">Continuar com selecionados</button>' : '<p class="muted">Nenhum freelancer ativo cadastrado.</p>');
      document.getElementById("closeStaffingPicker").addEventListener("click", () => { picker.hidden = true; });
      const confirm = document.getElementById("confirmStaffingSelection");
      if (confirm) confirm.addEventListener("click", () => {
        const ids = [...picker.querySelectorAll('input[type="checkbox"]:checked:not(:disabled)')].map(input => input.value);
        if (!ids.length) { setStatus("Marque pelo menos um freelancer que ainda não está na escala para " + roleLabel + ".", true); return; }
        if (typeof window.rhCittaOpenScaleForDate === "function") window.rhCittaOpenScaleForDate(date, roleLabel, ids);
      });
    } catch (error) {
      picker.innerHTML = '<p class="form-error">Não foi possível carregar os freelancers: ' + escapeHtml(error.message) + '</p>';
    }
  });
  document.getElementById("saveWalkIns").addEventListener("click", async () => {
    try { await saveWalkIns(); }
    catch (error) { console.error(error); setStatus("Não foi possível salvar a estimativa: " + error.message, true); }
  });
  const onRowClick = async event => {
    const editGuest = event.target.closest("[data-edit-guest]");
    const editGuestTable = event.target.closest("[data-edit-guest-table]");
    const editPeople = event.target.closest("[data-edit-people]");
    const deleteReservationBtn = event.target.closest("[data-delete-reservation]");
    const removeGuest = event.target.closest("[data-remove-guest]");
    const save = event.target.closest("[data-save-reservation]");
    const cancel = event.target.closest("[data-cancel-site-reservation]");
    const reject = event.target.closest("[data-reject-site-reservation]");
    const confirmBtn = event.target.closest("[data-confirm-site-reservation]");
    const suggestDateBtn = event.target.closest("[data-suggest-site-date]");
    const editRh = event.target.closest("[data-edit-rh-reservation]");
    const editTable = event.target.closest("[data-edit-table]");
    const attendance = event.target.closest("[data-attendance]");
    const guestPhone = event.target.closest("[data-guest-phone]");
    const cancelRh = event.target.closest("[data-cancel-rh-reservation]");
    const retryRh = event.target.closest("[data-retry-rh-sync]");
    const openCustomer = event.target.closest("[data-open-customer]");
    try {
      if (openCustomer) await openReservationCustomer(openCustomer.dataset.openCustomer, openCustomer.dataset.guestIndex);
      if (deleteReservationBtn) await deleteReservation(deleteReservationBtn.dataset.deleteReservation);
      if (removeGuest) { removeGuest.disabled = true; await removeReservationGuest(removeGuest.dataset.removeGuest, Number(removeGuest.dataset.guestIndex)); }
      if (editGuest) await editReservationGuest(editGuest.dataset.editGuest, Number(editGuest.dataset.guestIndex));
      if (editGuestTable) await editReservationGuestTable(editGuestTable.dataset.editGuestTable, Number(editGuestTable.dataset.guestIndex));
      if (editPeople) { const editor = document.querySelector('[data-people-editor="' + CSS.escape(editPeople.dataset.editPeople) + '"]'); if (editor) { editor.hidden = !editor.hidden; if (!editor.hidden) editor.querySelector("input")?.focus(); } }
      if (save) await saveReservationCount(save.dataset.saveReservation);
      if (cancel) await closeSiteReservation(cancel.dataset.cancelSiteReservation, "cancel");
      if (reject) await closeSiteReservation(reject.dataset.rejectSiteReservation, "reject");
      if (confirmBtn) { confirmBtn.disabled = true; await confirmSiteReservation(confirmBtn.dataset.confirmSiteReservation); }
      if (suggestDateBtn) suggestSiteAlternative(suggestDateBtn.dataset.suggestSiteDate);
      if (editRh) await editRhReservation(editRh.dataset.editRhReservation);
      if (editTable) await editReservationTable(editTable.dataset.editTable);
      if (attendance) { attendance.disabled = true; try { await markAttendance(attendance.dataset.attendanceId, attendance.dataset.attendance); } finally { attendance.disabled = false; } }
      if (guestPhone) await editGuestPhone(guestPhone.dataset.guestPhone);
      if (cancelRh) await cancelRhReservation(cancelRh.dataset.cancelRhReservation);
      if (retryRh) await retryRhReservationSync(retryRh.dataset.retryRhSync, retryRh);
    } catch (error) {
      console.error(error);
      setStatus("Não foi possível atualizar a reserva: " + error.message, true);
    }
  };
  // Delegação no document: mantém os botões funcionais após re-renderizações.
  // Remove o listener da renderização anterior para não acumular ações ao navegar.
  if (reservationRowClickHandler) {
    document.removeEventListener("click", reservationRowClickHandler);
  }
  reservationRowClickHandler = onRowClick;
  document.addEventListener("click", reservationRowClickHandler);
  bindPublicPanel();
  try { await loadPublicConfig(); renderPublicPanel(); renderClosedDayViews(); }
  catch (error) { console.error(error); setStatus("Não foi possível carregar a página de reservas: " + error.message, true); }
  try { await loadSavedData(); }
  catch (error) { console.error(error); setStatus("Não foi possível carregar os dados salvos: " + error.message, true); }
  try { await loadPendingSite(); }
  catch (error) { console.error(error); setStatus("Não foi possível carregar os pedidos do site: " + error.message, true); }
}