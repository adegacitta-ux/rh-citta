// Página pública de reservas (sem login). Lê a configuração e a ocupação do dia;
// grava a reserva + soma no contador do dia numa transação (as regras conferem as duas coisas juntas).
import { db } from "./firebase.js";
import { collection, doc, getDoc, runTransaction, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import {
  normalizeConfig, validateReservation, dateProblem, remainingSeats, fullNightNotice, FULL_NIGHT_HINT, publicFaq, saoPauloToday, sameDayClosed, SAME_DAY_CLOSED, addDays,
  formatDateBR, formatPhoneBR, holdAnswer, DELIVERY_URL, ADDRESS_URL, ARRIVAL_WINDOW
} from "./reservas-publico.mjs?v=20261224-hoje20h1";

const $ = id => document.getElementById(id);
const form = $("reservationForm");
const message = $("formMessage");
let config = normalizeConfig(null);
let today = saoPauloToday();
let todayClosed = sameDayClosed();
const bookedByDate = {};

$("deliveryLink").href = DELIVERY_URL;
$("addressLink").href = ADDRESS_URL;

function escapeHtml(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function showError(text, offerWhatsApp = false) {
  message.className = "rv-msg error";
  message.textContent = text;
  if (!offerWhatsApp) return;
  const link = document.createElement("a");
  link.href = $("unavailableLink").href;
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = "peça pelo WhatsApp";
  message.append(link, ".");
}
function clearError() { message.className = ""; message.textContent = ""; }

function renderFaq() {
  const items = publicFaq(config);
  $("faqCard").hidden = !items.length;
  $("faqList").innerHTML = items.map(item =>
    "<details><summary>" + escapeHtml(item.q) + "</summary><p>" + escapeHtml(item.a) + "</p></details>").join("");
}

// Reservas digitadas direto na agenda também ocupam lugar (somadas a cada 15 min pela função).
const calendarByDate = {};
async function calendarOn(date) {
  if (calendarByDate[date] != null) return calendarByDate[date];
  const snap = await getDoc(doc(db, "reservation_calendar_counts", date));
  calendarByDate[date] = snap.exists() ? Number(snap.data().people) || 0 : 0;
  return calendarByDate[date];
}
async function bookedOn(date) {
  if (bookedByDate[date] == null) {
    const snap = await getDoc(doc(db, "reservation_counts", date));
    bookedByDate[date] = snap.exists() ? Number(snap.data().people) || 0 : 0;
  }
  return bookedByDate[date] + await calendarOn(date);
}

// A página pode ficar aberta de um dia para o outro ou passar das 20h: refaz a conta antes de usar.
function refreshToday() {
  today = saoPauloToday();
  todayClosed = sameDayClosed();
  $("rvDate").min = todayClosed ? addDays(today, 1) : today;
  $("rvDate").max = addDays(today, config.daysAhead);
}

async function updateDateHint() {
  refreshToday();
  const date = $("rvDate").value;
  const hint = $("dateHint");
  hint.className = "rv-hint";
  hint.textContent = "";
  if (!date) { if (todayClosed) hint.textContent = SAME_DAY_CLOSED; return; }
  const problem = dateProblem(config, date, today, todayClosed);
  if (problem) { hint.className = "rv-hint warn"; hint.textContent = problem; return; }
  try {
    const left = remainingSeats(config, await bookedOn(date));
    if (!left) { hint.className = "rv-hint warn"; hint.textContent = FULL_NIGHT_HINT; }
    else if (left <= 10) { hint.className = "rv-hint warn"; hint.textContent = "Poucos lugares previstos para esta data. O pedido depende de confirmação da equipe pelo WhatsApp."; }
  } catch (error) { console.warn("ocupação", error); }
}

function setPeople(delta) {
  const input = $("rvPeople");
  const next = Math.min(config.maxPeoplePerReservation, Math.max(1, (Number(input.value) || 0) + delta));
  input.value = next;
}

async function start() {
  try {
    const snap = await getDoc(doc(db, "reservation_public", "config"));
    config = normalizeConfig(snap.exists() ? snap.data() : null);
  } catch (error) {
    // Sem a configuração não dá para saber se as reservas estão abertas: em vez de dizer que estão
    // fechadas, oferece o WhatsApp (ex.: navegador que bloqueia a verificação de robôs).
    console.error("config", error);
    $("loadingNote").hidden = true;
    $("unavailableNote").hidden = false;
    return;
  }
  renderFaq();
  $("loadingNote").hidden = true;
  if (!config.open || config.maxPeoplePerNight < 1) { $("closedNote").hidden = false; return; }
  form.hidden = false;
  const dateInput = $("rvDate");
  updateDateHint();
  $("rvPeople").max = config.maxPeoplePerReservation;
  dateInput.addEventListener("change", updateDateHint);
  $("peopleMinus").addEventListener("click", () => setPeople(-1));
  $("peoplePlus").addEventListener("click", () => setPeople(1));
  $("rvAccessibility").addEventListener("change", () => {
    $("rvAccessibilityDetailsWrap").hidden = $("rvAccessibility").value !== "yes";
    if ($("rvAccessibility").value !== "yes") $("rvAccessibilityDetails").value = "";
  });
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  clearError();
  if ($("rvWebsite").value.trim()) return;
  const raw = {
    name: $("rvName").value, phone: $("rvPhone").value, date: $("rvDate").value,
    people: Number($("rvPeople").value), note: $("rvNote").value,
    accessibilityNeeded: $("rvAccessibility").value === "yes",
    accessibilityNotes: $("rvAccessibilityDetails").value, privacy: $("rvPrivacy").checked
  };
  refreshToday();
  let booked = 0;
  try { if (raw.date && !dateProblem(config, raw.date, today, todayClosed)) booked = await bookedOn(raw.date); } catch (error) { console.warn(error); }
  const result = validateReservation(raw, config, today, booked, todayClosed);
  if (!result.ok) { showError(result.errors[0]); return; }
  const data = result.data;
  const button = $("rvSubmit");
  button.disabled = true;
  button.textContent = "Enviando…";
  try {
    await runTransaction(db, async tx => {
      const countRef = doc(db, "reservation_counts", data.date);
      const countSnap = await tx.get(countRef);
      const current = countSnap.exists() ? Number(countSnap.data().people) || 0 : 0;
      const reservationRef = doc(collection(db, "reservations"));
      tx.set(reservationRef, {
        source: "site", date: data.date, name: data.name, phone: data.phone,
        people: data.people, note: data.note, accessibilityNeeded: data.accessibilityNeeded,
        accessibilityNotes: data.accessibilityNotes, status: "pending", privacyAccepted: true,
        createdAt: serverTimestamp(), updatedAt: serverTimestamp()
      });
      tx.set(countRef, { date: data.date, people: current + data.people, lastReservationId: reservationRef.id });
    });
    form.hidden = true;
    $("faqCard").hidden = true;
    const done = $("doneNote");
    done.hidden = false;
    const hold = holdAnswer(config);
    const full = fullNightNotice(config, booked, data.people);
    // A reserva só vale depois que a equipe confirma pelo WhatsApp (pedido do Ronan, 14/12/2026).
    done.innerHTML = '<div class="rv-check">✓</div><h2>Pedido de reserva enviado!</h2><p>Obrigado, ' + escapeHtml(data.name.split(" ")[0]) + '. <b>Este pedido ainda não é uma reserva confirmada.</b> Vamos verificar a disponibilidade, a capacidade do salão e a organização das mesas e entraremos em contato pelo WhatsApp ' + escapeHtml(formatPhoneBR(data.phone)) + ' para confirmar ou combinar outra opção.</p>' +
      '<dl><dt>Data</dt><dd>' + escapeHtml(formatDateBR(data.date)) + '</dd><dt>Chegada</dt><dd>' + escapeHtml(ARRIVAL_WINDOW.charAt(0).toUpperCase() + ARRIVAL_WINDOW.slice(1)) + '</dd>' +
      '<dt>Pessoas</dt><dd>' + data.people + '</dd><dt>WhatsApp</dt><dd>' + escapeHtml(formatPhoneBR(data.phone)) + '</dd>' +
      (data.accessibilityNeeded ? '<dt>Acessibilidade</dt><dd>Sim' + (data.accessibilityNotes ? ' — ' + escapeHtml(data.accessibilityNotes) : '') + '</dd>' : '') + '</dl>' +
      (full ? '<p class="rv-hint warn">' + escapeHtml(full) + '</p>' : '') +
      (hold ? '<p class="rv-hint">' + escapeHtml(hold) + '</p>' : '') +
      '<p class="rv-hint">Precisa mudar ou cancelar? É só responder no WhatsApp.</p>';
    done.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    console.error("reserva", error);
    delete bookedByDate[data.date];
    delete calendarByDate[data.date];
    showError("Não foi possível enviar o pedido agora. Tente de novo em instantes ou ", true);
    button.disabled = false;
    button.textContent = "Pedir reserva";
  }
});

start();
