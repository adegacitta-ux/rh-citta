import { auth, db } from "./firebase.js";
import {
  collection, doc, getDoc, getDocs, setDoc, updateDoc, serverTimestamp, query, where
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const RESERVATION_CALENDAR_ID = "adegacitta@gmail.com";
const RESERVATION_CLIENT_ID = "530429354017-osvrb5jbl0dv69bmvus4q6eheeodj9c9.apps.googleusercontent.com";
const RESERVATION_SCOPE = "https://www.googleapis.com/auth/calendar.events.readonly";
const RESERVATION_CONSENT_KEY = "rhCittaReservationsCalendarReadonlyConsent";
let reservationToken = null;
let reservationTokenClient = null;
let currentDate = "";
let currentReservations = [];
let daySettings = { walkIns: 0 };
let releaseRefreshTimer = null;
let monthlyReservations = [];
let monthlySettings = [];
let monthlyShifts = [];
let monthlyEmployeeNames = {};
let currentMonth = "";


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
function isReservationEvent(event) {
  return /reserva/i.test(reservationText(event));
}
function parsePeople(event) {
  const description = String(event.description || "");
  const summary = String(event.summary || "");
  const pattern = /(\d{1,3})\s*(?:pessoas?|pax|adultos?|clientes?)/gi;
  function collect(text) {
    const found = [];
    let match;
    while ((match = pattern.exec(text)) !== null) found.push(Number(match[1]));
    pattern.lastIndex = 0;
    return found;
  }
  const descriptionCounts = collect(description);
  const counts = descriptionCounts.length ? descriptionCounts : collect(summary);
  return counts.length ? counts.reduce((sum, value) => sum + value, 0) : null;
}
function effectiveStatus(item, date) {
  if (item.status === "arrived") return "arrived";
  if (item.status === "released" || item.status === "cancelled") return item.status;
  if (date < todayInSaoPaulo()) return "released";
  if (date === todayInSaoPaulo()) {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(new Date());
    const hour = Number(parts.find(part => part.type === "hour").value);
    if (hour >= 20) return "released";
  }
  return "pending";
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
async function loadSavedData() {
  const [reservationSnap, settingsSnap] = await Promise.all([
    getDocs(query(collection(db, "reservations"), where("date", "==", currentDate))),
    getDoc(doc(db, "reservation_day_settings", currentDate))
  ]);
  currentReservations = reservationSnap.docs.map(item => ({ id: item.id, ...item.data() }))
    .filter(item => item.status !== "cancelled")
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
  const parsedPeople = parsePeople(event);
  const people = previous.peopleOverride === true ? previous.people : parsedPeople;
  await setDoc(ref, {
    googleEventId: event.id, googleCalendarId: RESERVATION_CALENDAR_ID, date,
    name: event.summary || "Reserva sem nome", description: event.description || "",
    people: Number.isFinite(Number(people)) && people !== null ? Number(people) : null,
    peopleParsed: parsedPeople, peopleOverride: previous.peopleOverride === true,
    status: previous.status || "pending",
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
  const [reservations, settings, shifts, employees] = await Promise.all([
    getDocs(query(collection(db, "reservations"), where("date", ">=", start), where("date", "<", end))),
    getDocs(query(collection(db, "reservation_day_settings"), where("date", ">=", start), where("date", "<", end))),
    getDocs(query(collection(db, "shifts"), where("date", ">=", start), where("date", "<", end))),
    getDocs(query(collection(db, "employees"), where("status", "==", "active")))
  ]);
  monthlyReservations = reservations.docs.map(item => ({ id: item.id, ...item.data() }));
  monthlySettings = settings.docs.map(item => item.data());
  monthlyShifts = shifts.docs.map(item => ({ id: item.id, ...item.data() })).filter(item => item.status !== "cancelled");
  monthlyEmployeeNames = Object.fromEntries(employees.docs.map(item => [item.id, item.data().fullName || item.data().email || "Freelancer"]));
  renderMonthlyView();
}
function monthDaySummary(date) {
  const records = monthlyReservations.filter(item => item.date === date && item.status !== "cancelled");
  const settings = monthlySettings.find(item => item.date === date) || {};
  let booked = 0, arrived = 0, missing = 0;
  records.forEach(item => {
    const status = effectiveStatus(item, date);
    if (item.people == null || !Number.isFinite(Number(item.people)) || Number(item.people) <= 0) missing++;
    else {
      if (status === "pending" || status === "arrived") booked += Number(item.people);
      if (status === "arrived") arrived += Number(item.actualPeople == null ? item.people : item.actualPeople);
    }
  });
  const afterRelease = date < todayInSaoPaulo() ||
    (date === todayInSaoPaulo() && effectiveStatus({ status: "pending" }, date) === "released");
  return { reservations: records.length, missing, people: (afterRelease ? arrived : booked) + Math.max(0, Number(settings.walkIns) || 0) };
}
function monthDayStaffSummary(date) {
  const shifts = monthlyShifts.filter(item => item.date === date);
  const roles = [
    { label: "Garçons", match: /garçon|garcom|sal[aã]o/i },
    { label: "Bar", match: /bar/i },
    { label: "Cozinha", match: /cozinha/i },
    { label: "Fritadeira", match: /fritadeira|fritura/i }
  ];
  return roles.map(role => {
    const assigned = shifts.filter(item => role.match.test(item.role || ""));
    return { label: role.label, count: assigned.length, names: assigned.map(item => monthlyEmployeeNames[item.uid] || "Freelancer") };
  });
}
function renderMonthlyView() {
  const host = document.getElementById("reservationMonthlyCalendar");
  const title = document.getElementById("reservationMonthLabel");
  if (!host || !title) return;
  title.textContent = monthLabel(currentMonth);
  const [year, month] = currentMonth.split("-").map(Number);
  const offset = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  let html = ["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"].map(d => '<div class="reservation-month-weekday">' + d + '</div>').join("");
  for (let i=0;i<offset;i++) html += '<div class="reservation-month-empty"></div>';
  const summaries = [];
  for (let day=1;day<=days;day++) {
    const date = currentMonth + "-" + String(day).padStart(2,"0");
    const item = monthDaySummary(date); summaries.push(item);
    const level = item.people >= 80 ? "high" : item.people >= 40 ? "medium" : "low";
    const staffing = STAFFING.map(role => ({waiters:"G",bar:"B",kitchen:"C",fryer:"F"}[role.key]) + " " + (item.people > 0 ? Math.ceil(item.people / role.healthy) : 0)).join(" · ");
    const assigned = monthDayStaffSummary(date);
    const actual = assigned.map(role => role.label.slice(0,1) + " " + role.count).join(" · ");
    const assignedNames = assigned.map(role => role.label + ": " + (role.names.length ? role.names.join(", ") : "ninguém escalado")).join(" | ");
    html += '<button type="button" class="reservation-month-day ' + level + (date === todayInSaoPaulo() ? ' is-today' : '') + '" data-open-reservation-day="' + date + '">' +
      '<span class="reservation-month-day-number">' + day + '</span><strong>' + item.people + ' <small>pessoas</small></strong>' +
      '<span>' + item.reservations + ' reserva(s)</span><span class="reservation-month-staff">Necessidade: ' + staffing + '</span>' +
      '<span class="reservation-month-assigned" title="' + escapeHtml(assignedNames) + '">Escalados: ' + actual + '</span>' +
      (item.missing ? '<em>' + item.missing + ' sem quantidade</em>' : '') + '</button>';
  }
  const trailing = (7 - ((offset + days) % 7)) % 7;
  for (let i=0;i<trailing;i++) html += '<div class="reservation-month-empty"></div>';
  host.innerHTML = html;
  const total = summaries.reduce((n,item)=>n+item.people,0);
  const count = summaries.reduce((n,item)=>n+item.reservations,0);
  const missing = summaries.reduce((n,item)=>n+item.missing,0);
  const summary = document.getElementById("reservationMonthSummary");
  if (summary) summary.innerHTML = '<div><strong>' + count + '</strong><span>reservas no mês</span></div><div><strong>' + total + '</strong><span>pessoas previstas somadas por dia</span></div><div><strong>' + missing + '</strong><span>reservas sem quantidade</span></div>';
}
function setReservationView(view) {
  document.getElementById("reservationDailyView").hidden = view !== "daily";
  document.getElementById("reservationMonthlyView").hidden = view !== "monthly";
  document.getElementById("showDailyReservations").classList.toggle("active", view === "daily");
  document.getElementById("showMonthlyReservations").classList.toggle("active", view === "monthly");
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
function reservationCounts() {
  let booked = 0, arrived = 0, missingCount = 0, activeReservations = 0;
  currentReservations.forEach(item => {
    const status = effectiveStatus(item, currentDate);
    if (status === "cancelled") return;
    activeReservations++;
    const people = Number(item.people);
    if (item.people == null || !Number.isFinite(people) || people <= 0) missingCount++;
    else {
      if (status === "pending" || status === "arrived") booked += people;
      if (status === "arrived") arrived += Number(item.actualPeople == null ? people : item.actualPeople);
    }
  });
  const afterRelease = currentDate < todayInSaoPaulo() ||
    (currentDate === todayInSaoPaulo() && effectiveStatus({ status: "pending" }, currentDate) === "released");
  return { booked, arrived, missingCount, activeReservations, afterRelease };
}
function staffingMarkup(people) {
  return STAFFING.map(role => {
    const count = people > 0 ? Math.ceil(people / role.healthy) : 0;
    const maxHealthy = count * role.healthy;
    const perPerson = count ? people / count : 0;
    const state = perPerson > role.attention ? "danger" : perPerson > role.healthy ? "warning" : "success";
    return '<button type="button" class="reservation-staff-card reservation-staff-select" data-staff-role="' + role.key + '" data-staff-label="' + escapeHtml(role.label) + '" aria-label="Escolher freelancer para ' + escapeHtml(role.label) + '"><div><b>' + role.label + '</b><small>' +
      role.healthy + ' clientes por profissional · atenção acima de ' + role.attention +
      '</small></div><strong>' + count + '</strong><span class="reservation-state ' + state + '">' +
      (count ? (perPerson <= role.healthy ? "Dentro da meta saudável" : "Próximo do limite") : "Sem previsão de equipe") +
      '</span><small>Capacidade saudável calculada: ' + maxHealthy + ' clientes</small><em>Toque para escolher freelancer</em></button>';
  }).join("");
}
function renderReservationData() {
  const list = document.getElementById("reservationList");
  const stats = document.getElementById("reservationStats");
  const walkInsInput = document.getElementById("walkInEstimate");
  const staffing = document.getElementById("reservationStaffing");
  if (!list || !stats || !walkInsInput || !staffing) return;
  const counts = reservationCounts();
  const basePeople = counts.afterRelease ? counts.arrived : counts.booked;
  const walkIns = Math.max(0, Number(daySettings.walkIns) || 0);
  const expected = basePeople + walkIns;
  stats.innerHTML = [
    '<article class="stat-card"><div class="stat-top"><span>Reservas no dia</span><span>▦</span></div><strong>' + counts.activeReservations + '</strong><small>Registros encontrados</small></article>',
    '<article class="stat-card"><div class="stat-top"><span>Pessoas reservadas</span><span>♙</span></div><strong>' + counts.booked + '</strong><small>Reservas ainda protegidas</small></article>',
    '<article class="stat-card"><div class="stat-top"><span>Pessoas que chegaram</span><span>✓</span></div><strong>' + counts.arrived + '</strong><small>Chegadas confirmadas</small></article>',
    '<article class="stat-card"><div class="stat-top"><span>Público usado no cálculo</span><span>◎</span></div><strong>' + expected + '</strong><small>' + (counts.afterRelease ? "Chegadas + clientes sem reserva" : "Reservas + clientes sem reserva estimados") + '</small></article>'
  ].join("");
  walkInsInput.value = walkIns;
  staffing.innerHTML = '<div class="reservation-staff-summary"><div><span class="eyebrow">PÚBLICO DE REFERÊNCIA</span><strong>' + expected + ' pessoas</strong><small>' +
    (counts.afterRelease ? "Após as 20h, considera somente reservas com chegada confirmada." : "Antes das 20h, considera todas as reservas com quantidade informada.") +
    '</small></div><span class="reservation-provisional">Parâmetros iniciais</span></div><div class="reservation-staff-grid">' +
    staffingMarkup(expected) + '</div><div id="staffingEmployeePicker" class="staffing-employee-picker" hidden></div><p class="muted reservation-note">A previsão considera 100% das pessoas reservadas até as 20h. Clientes sem reserva devem ser estimados manualmente. O ERP ainda não aplica uma taxa histórica de comparecimento.</p><div class="reservation-scale-action"><button class="btn btn-dark" id="scheduleTeamForDate" type="button">Escalar equipe para este dia</button><small>Abre a agenda de freelancers com a data já preenchida.</small></div>';
  if (!currentReservations.length) {
    list.innerHTML = '<p class="muted">Nenhuma reserva importada para esta data. Conecte a agenda e clique em “Importar / atualizar reservas”.</p>';
    return;
  }
  const missingNotice = counts.missingCount ? "<div class=\"reservation-missing-note\">" + counts.missingCount + " reserva(s) sem quantidade de pessoas. Preencha os campos abaixo para que entrem no dimensionamento.</div>" : "";
  list.innerHTML = missingNotice + currentReservations.map(item => {
    const status = effectiveStatus(item, currentDate);
    const statusLabels = { pending: "Aguardando", arrived: "Chegou", released: "Liberada", cancelled: "Cancelada" };
    const statusClass = { pending: "warning", arrived: "success", released: "muted", cancelled: "muted" };
    const people = item.people == null ? "" : item.people;
    const actions = '<button class="btn btn-outline btn-small" type="button" data-save-reservation="' + escapeHtml(item.id) + '">Salvar pessoas</button>' +
      '<button class="btn btn-dark btn-small" type="button" data-arrive-reservation="' + escapeHtml(item.id) + '">Confirmar chegada</button>' +
      '<button class="text-button" type="button" data-release-reservation="' + escapeHtml(item.id) + '">Liberar mesa</button>';
    return '<article class="reservation-row" data-reservation-row="' + escapeHtml(item.id) + '">' +
      '<div class="reservation-row-main"><div><b>' + escapeHtml(item.name || "Reserva") + '</b><small>' +
      escapeHtml((item.description || "").replace(/\s+/g, " ").slice(0, 180) || "Sem observações") +
      '</small></div><span class="reservation-state ' + (statusClass[status] || "muted") + '">' + statusLabels[status] + '</span></div>' +
      '<div class="reservation-row-controls"><label>Quantidade de pessoas<input type="number" min="1" max="300" step="1" data-people-input="' + escapeHtml(item.id) + '" value="' + people + '" placeholder="Informar quantidade"></label>' +
      '<div class="reservation-row-actions">' + actions + '</div></div></article>';
  }).join("");
}
async function saveReservationCount(id, markArrived) {
  const input = document.querySelector('[data-people-input="' + CSS.escape(id) + '"]');
  const value = input ? Number(input.value) : NaN;
  if (!Number.isInteger(value) || value < 1 || value > 300) {
    setStatus("Informe uma quantidade válida de 1 a 300 pessoas para esta reserva.", true);
    return;
  }
  const patch = { people: value, peopleOverride: true, updatedAt: serverTimestamp() };
  const current = currentReservations.find(item => item.id === id);
  if (markArrived) {
    patch.status = "arrived";
    patch.actualPeople = value;
    patch.arrivedAt = serverTimestamp();
  } else if (current && effectiveStatus(current, currentDate) === "arrived") {
    patch.actualPeople = value;
  }
  await updateDoc(doc(db, "reservations", id), patch);
  await loadSavedData();
  setStatus(markArrived ? "Chegada registrada. A quantidade real foi considerada no planejamento." : "Quantidade de pessoas atualizada.", false);
}
async function releaseReservation(id) {
  await updateDoc(doc(db, "reservations", id), { status: "released", releasedAt: serverTimestamp(), updatedAt: serverTimestamp() });
  await loadSavedData();
  setStatus("Reserva liberada para atendimento sem reserva.", false);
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
  container.innerHTML = '<div class="welcome-row"><div><div class="eyebrow">PLANEJAMENTO OPERACIONAL</div><h1>Reservas e dimensionamento</h1><p class="muted">Consulte as reservas do Google Calendar e estime a equipe necessária.</p></div><span class="demo-tag">ACESSO ADMINISTRATIVO</span></div>' +
    '<div class="panel reservation-connect-panel"><div><div class="eyebrow">GOOGLE CALENDAR · SOMENTE LEITURA</div><h2>Agenda de reservas</h2><p class="muted">O ERP consulta a agenda adegacitta@gmail.com. Nenhum evento será criado, editado ou excluído.</p></div><div class="reservation-connect-actions"><label>Data de operação<input id="reservationDate" type="date"></label><button class="btn btn-outline" id="connectReservations" type="button">Conectar agenda</button><button class="btn btn-dark" id="syncReservations" type="button">Importar / atualizar reservas</button></div><p class="calendar-sync-status" id="reservationSyncStatus" role="status">Conecte sua agenda para importar as reservas. O acesso será somente de leitura.</p></div>' +
    '<div class="reservation-view-switch"><button type="button" class="btn btn-outline active" id="showDailyReservations">Visão diária</button><button type="button" class="btn btn-outline" id="showMonthlyReservations">Visão mensal</button></div>' +
    '<section id="reservationDailyView">' +
    '<div class="stats-grid" id="reservationStats"><article class="stat-card"><div class="stat-top"><span>Reservas no dia</span></div><strong>—</strong></article></div>' +
    '<div class="panel"><div class="panel-heading"><div><div class="eyebrow">LISTA DO DIA</div><h2>Reservas importadas</h2></div><span class="muted">Reservas não ocupadas saem da previsão às 20h</span></div><div id="reservationList"><p class="muted">Carregando...</p></div></div>' +
    '<div class="panel reservation-planning-panel"><div><div class="eyebrow">PREVISÃO DE MOVIMENTO</div><h2>Clientes sem reserva</h2><p class="muted">Informe uma estimativa adicional para clientes que chegam sem reserva. Esse número será somado ao público previsto.</p></div><div class="reservation-walkin-control"><label>Clientes adicionais estimados<input id="walkInEstimate" type="number" min="0" max="1000" step="1" value="0"></label><button class="btn btn-outline" id="saveWalkIns" type="button">Salvar estimativa</button></div><div class="eyebrow">DIMENSIONAMENTO DE FREELANCERS</div><div id="reservationStaffing"><p class="muted">Calculando...</p></div></div></section>' +
    '<section id="reservationMonthlyView" hidden><div class="panel reservation-month-panel"><div class="reservation-month-toolbar"><div><div class="eyebrow">PLANEJAMENTO DO MÊS</div><h2 id="reservationMonthLabel">Mês</h2></div><div class="reservation-month-actions"><input id="reservationMonth" type="month"><button class="btn btn-dark" id="syncReservationsMonth" type="button">Importar mês</button></div></div><div class="reservation-month-summary" id="reservationMonthSummary"></div><div class="reservation-month-grid" id="reservationMonthlyCalendar"></div><p class="muted reservation-month-note">Selecione qualquer dia para abrir sua visão diária. A previsão mensal soma o público estimado de cada dia; não representa pessoas únicas.</p></div></section>';
  currentDate = todayInSaoPaulo();
  currentMonth = currentDate.slice(0, 7);
  const dateInput = document.getElementById("reservationDate");
  const monthInput = document.getElementById("reservationMonth");
  dateInput.value = currentDate;
  monthInput.value = currentMonth;
  document.getElementById("connectReservations").addEventListener("click", async () => {
    const button = document.getElementById("connectReservations");
    button.disabled = true;
    try {
      await requestReservationToken();
      setStatus("Agenda conectada com permissão somente de leitura.", false);
      await importReservations();
    } catch (error) {
      setStatus("Não foi possível conectar: " + error.message, true);
    } finally { button.disabled = false; }
  });
  document.getElementById("syncReservations").addEventListener("click", importReservations);
  document.getElementById("showDailyReservations").addEventListener("click", () => setReservationView("daily"));
  document.getElementById("showMonthlyReservations").addEventListener("click", () => setReservationView("monthly"));
  monthInput.addEventListener("change", async () => {
    currentMonth = monthInput.value || todayInSaoPaulo().slice(0, 7);
    await loadMonthlyData();
  });
  document.getElementById("syncReservationsMonth").addEventListener("click", importReservationsForMonth);
  document.getElementById("reservationMonthlyCalendar").addEventListener("click", async event => {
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
    const card = event.target.closest("[data-staff-role]");
    if (!card) return;
    const picker = document.getElementById("staffingEmployeePicker");
    const roleKey = card.dataset.staffRole;
    const roleLabel = card.dataset.staffLabel;
    picker.hidden = false;
    picker.innerHTML = '<p class="muted">Carregando freelancers ativos...</p>';
    try {
      const snap = await getDocs(query(collection(db, "employees"), where("status", "==", "active")));
      const employees = snap.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => (a.fullName || "").localeCompare(b.fullName || "", "pt-BR"));
      picker.innerHTML = '<div class="staffing-picker-heading"><div><b>Escolher para ' + escapeHtml(roleLabel) + '</b><small>' + dateLabel(currentDate) + '</small></div><button type="button" class="text-button" id="closeStaffingPicker">Fechar</button></div>' +
        (employees.length ? '<div class="staffing-picker-list">' + employees.map(employee => '<label><input type="checkbox" value="' + escapeHtml(employee.id) + '"><span>' + escapeHtml(employee.fullName || employee.email || "Freelancer") + '</span></label>').join("") + '</div><button type="button" class="btn btn-dark" id="confirmStaffingSelection">Continuar com selecionados</button>' : '<p class="muted">Nenhum freelancer ativo cadastrado.</p>');
      document.getElementById("closeStaffingPicker").addEventListener("click", () => { picker.hidden = true; });
      const confirm = document.getElementById("confirmStaffingSelection");
      if (confirm) confirm.addEventListener("click", () => {
        const ids = [...picker.querySelectorAll('input[type="checkbox"]:checked')].map(input => input.value);
        if (!ids.length) { setStatus("Selecione pelo menos um freelancer para " + roleLabel + ".", true); return; }
        if (typeof window.rhCittaOpenScaleForDate === "function") window.rhCittaOpenScaleForDate(currentDate, roleLabel, ids);
      });
    } catch (error) {
      picker.innerHTML = '<p class="form-error">Não foi possível carregar os freelancers: ' + escapeHtml(error.message) + '</p>';
    }
  });
  document.getElementById("scheduleTeamForDate").addEventListener("click", () => {
    if (typeof window.rhCittaOpenScaleForDate === "function") window.rhCittaOpenScaleForDate(currentDate);
    else setStatus("Não foi possível abrir a escala. Atualize a página e tente novamente.", true);
  });
  document.getElementById("saveWalkIns").addEventListener("click", async () => {
    try { await saveWalkIns(); }
    catch (error) { console.error(error); setStatus("Não foi possível salvar a estimativa: " + error.message, true); }
  });
  document.getElementById("reservationList").addEventListener("click", async event => {
    const save = event.target.closest("[data-save-reservation]");
    const arrive = event.target.closest("[data-arrive-reservation]");
    const release = event.target.closest("[data-release-reservation]");
    try {
      if (save) await saveReservationCount(save.dataset.saveReservation, false);
      if (arrive) await saveReservationCount(arrive.dataset.arriveReservation, true);
      if (release) await releaseReservation(release.dataset.releaseReservation);
    } catch (error) {
      console.error(error);
      setStatus("Não foi possível atualizar a reserva: " + error.message, true);
    }
  });
  try { await loadSavedData(); }
  catch (error) { console.error(error); setStatus("Não foi possível carregar os dados salvos: " + error.message, true); }
}
