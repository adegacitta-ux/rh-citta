// Página pública de reservas (sem login). Lê a configuração e a ocupação do dia;
// grava a reserva + soma no contador do dia numa transação (as regras conferem as duas coisas juntas).
import { db } from "./firebase.js";
import { collection, doc, getDoc, runTransaction, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import {
  normalizeConfig, validateReservation, dateProblem, remainingSeats, publicFaq, saoPauloToday, addDays,
  formatDateBR, formatPhoneBR, holdAnswer, DELIVERY_URL, ADDRESS_URL
} from "./reservas-publico.mjs?v=20261214-confirmar1";

const $ = id => document.getElementById(id);
const form = $("reservationForm");
const message = $("formMessage");
let config = normalizeConfig(null);
let today = saoPauloToday();
const bookedByDate = {};

$("deliveryLink").href = DELIVERY_URL;
$("addressLink").href = ADDRESS_URL;

function escapeHtml(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function showError(text) {
  message.className = "rv-msg error";
  message.textContent = text;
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

async function updateDateHint() {
  const date = $("rvDate").value;
  const hint = $("dateHint");
  hint.className = "rv-hint";
  hint.textContent = "";
  if (!date) return;
  const problem = dateProblem(config, date, today);
  if (problem) { hint.className = "rv-hint warn"; hint.textContent = problem; return; }
  try {
    const left = remainingSeats(config, await bookedOn(date));
    if (!left) { hint.className = "rv-hint full"; hint.textContent = "Esta data já está lotada. Escolha outra."; }
    else if (left <= 10) { hint.className = "rv-hint warn"; hint.textContent = "Últimos lugares para " + formatDateBR(date) + "."; }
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
    console.error("config", error);
  }
  today = saoPauloToday();
  renderFaq();
  $("loadingNote").hidden = true;
  if (!config.open || config.maxPeoplePerNight < 1 || !config.times.length) { $("closedNote").hidden = false; return; }
  form.hidden = false;
  const dateInput = $("rvDate");
  dateInput.min = today;
  dateInput.max = addDays(today, config.daysAhead);
  $("rvTime").innerHTML = '<option value="">Escolha</option>' + config.times.map(t => '<option value="' + t + '">' + t + "</option>").join("");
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
    name: $("rvName").value, phone: $("rvPhone").value, date: $("rvDate").value, time: $("rvTime").value,
    people: Number($("rvPeople").value), note: $("rvNote").value,
    accessibilityNeeded: $("rvAccessibility").value === "yes",
    accessibilityNotes: $("rvAccessibilityDetails").value, privacy: $("rvPrivacy").checked
  };
  let booked = 0;
  try { if (raw.date && !dateProblem(config, raw.date, today)) booked = await bookedOn(raw.date); } catch (error) { console.warn(error); }
  const result = validateReservation(raw, config, today, booked);
  if (!result.ok) { showError(result.errors[0]); return; }
  const data = result.data;
  const button = $("rvSubmit");
  button.disabled = true;
  button.textContent = "Enviando…";
  let fromCalendar = 0;
  try { fromCalendar = await calendarOn(data.date); } catch (error) { console.warn(error); }
  try {
    await runTransaction(db, async tx => {
      const countRef = doc(db, "reservation_counts", data.date);
      const countSnap = await tx.get(countRef);
      const current = countSnap.exists() ? Number(countSnap.data().people) || 0 : 0;
      if (current + fromCalendar + data.people > config.maxPeoplePerNight) {
        bookedByDate[data.date] = current;
        throw new Error("LOTADO");
      }
      const reservationRef = doc(collection(db, "reservations"));
      tx.set(reservationRef, {
        source: "site", date: data.date, time: data.time, name: data.name, phone: data.phone,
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
    // A reserva só vale depois que a equipe confirma pelo WhatsApp (pedido do Ronan, 14/12/2026).
    done.innerHTML = '<div class="rv-check">✓</div><h2>Pedido de reserva enviado!</h2><p>Obrigado, ' + escapeHtml(data.name.split(" ")[0]) + '. <b>Vamos confirmar sua reserva pelo WhatsApp</b> ' + escapeHtml(formatPhoneBR(data.phone)) + '. Ela só vale depois da nossa confirmação.</p>' +
      '<dl><dt>Data</dt><dd>' + escapeHtml(formatDateBR(data.date)) + '</dd><dt>Horário</dt><dd>' + escapeHtml(data.time) + '</dd>' +
      '<dt>Pessoas</dt><dd>' + data.people + '</dd><dt>WhatsApp</dt><dd>' + escapeHtml(formatPhoneBR(data.phone)) + '</dd>' +
      (data.accessibilityNeeded ? '<dt>Acessibilidade</dt><dd>Sim' + (data.accessibilityNotes ? ' — ' + escapeHtml(data.accessibilityNotes) : '') + '</dd>' : '') + '</dl>' +
      (hold ? '<p class="rv-hint">' + escapeHtml(hold) + '</p>' : '') +
      '<p class="rv-hint">Precisa mudar ou cancelar? É só responder no WhatsApp.</p>';
    done.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    console.error("reserva", error);
    if (error.message === "LOTADO") {
      const left = remainingSeats(config, bookedByDate[data.date] + fromCalendar);
      showError(left ? "Nesta data só temos lugar para mais " + left + (left === 1 ? " pessoa." : " pessoas.") : "Esta data acabou de lotar. Escolha outra.");
      updateDateHint();
    } else {
      delete bookedByDate[data.date];
      delete calendarByDate[data.date];
      showError("Não foi possível reservar agora. Confira os dados e tente de novo em instantes.");
    }
    button.disabled = false;
    button.textContent = "Pedir reserva";
  }
});

start();
