// Aba Clientes da tela Reservas (só gestão). Regras puras em clientes.mjs; documentação em docs/RESERVAS-AGENDA.md.
import { auth, db } from "./firebase.js";
import { collection, doc, getDocs, setDoc, serverTimestamp, query, where } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { attendanceOf, canMarkAttendance, buildCustomers, searchCustomers, phoneForName, validateCustomer, formatBirthday, historyStart } from "./clientes.mjs?v=20261222-presenca1";
import { formatPhoneBR, whatsappLink, formatDateBR, saoPauloToday } from "./reservas-publico.mjs?v=20261221-manualwhats1";

const STATUS = { pending: "a confirmar", confirmed: "confirmada", arrived: "compareceu", cancelled: "cancelada", released: "liberada" };
const INTRO = "Montado sozinho com os pedidos do site e as reservas do RH que têm WhatsApp. Só a gestão vê.";
const ATTENDANCE = { came: "veio", no_show: "não veio" };
let customers = [];
let loading = null;

function escapeHtml(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function plural(count, one, many) { return count + " " + (count === 1 ? one : many); }

// Uma leitura por abertura da tela; `fresh` relê (abrir a aba, salvar, excluir).
export function loadCustomers(fresh = false) {
  if (loading && !fresh) return loading;
  const today = saoPauloToday();
  loading = Promise.all([
    getDocs(query(collection(db, "reservations"), where("date", ">=", historyStart(today)))),
    getDocs(collection(db, "customers"))
  ]).then(([reservations, profiles]) => {
    const read = snap => snap.docs.map(item => ({ ...item.data(), id: item.id }));
    customers = buildCustomers(read(reservations), read(profiles), today);
    return customers;
  }).catch(error => { loading = null; throw error; });
  return loading;
}

function historyState(reservation) {
  const attendance = canMarkAttendance(reservation, saoPauloToday()) ? ATTENDANCE[attendanceOf(reservation)] : "";
  return attendance || STATUS[reservation.status] || reservation.status || "";
}
function customerRow(item) {
  const summary = [
    item.visits ? plural(item.visits, "visita", "visitas") + ", última em " + formatDateBR(item.lastDate) : "Nenhuma visita ainda",
    item.missed ? plural(item.missed, "falta", "faltas") : "",
    item.nextDate ? "próxima: " + formatDateBR(item.nextDate) : "",
    item.birthday ? "🎂 " + formatBirthday(item.birthday) : ""
  ].filter(Boolean).join(" · ");
  const history = item.history.length
    ? '<ul class="customer-history">' + item.history.slice(0, 10).map(r => '<li><span>' + escapeHtml(formatDateBR(r.date)) + '</span><span>' + (Number(r.people) || "?") + ' pess. · ' + escapeHtml(historyState(r)) + '</span></li>').join("") + '</ul>'
    : '<p class="muted">Sem reservas nos últimos 12 meses.</p>';
  return '<details class="customer-row" data-customer="' + escapeHtml(item.key) + '"><summary><span><b>' + escapeHtml(item.name) + '</b><small>' + escapeHtml(formatPhoneBR(item.key)) + '</small><small>' + escapeHtml(summary) + '</small>' +
    (item.notes ? '<small class="customer-notes">' + escapeHtml(item.notes) + '</small>' : '') + '</span></summary>' +
    '<form class="customer-form"><label>Nome<input name="name" maxlength="80" required value="' + escapeHtml(item.name) + '"></label>' +
    '<label>Aniversário (dia/mês)<input name="birthday" maxlength="5" placeholder="05/03" value="' + escapeHtml(formatBirthday(item.birthday)) + '"></label>' +
    '<label class="wide">Observações<textarea name="notes" maxlength="300" rows="2" placeholder="Ex.: prefere mesa na área externa">' + escapeHtml(item.notes) + '</textarea></label>' +
    '<div class="reservation-row-actions wide"><button class="btn btn-dark btn-small" type="submit">Salvar</button>' +
    '<a class="btn btn-outline btn-small" href="' + escapeHtml(whatsappLink(item.key)) + '" target="_blank" rel="noopener">💬 WhatsApp</a>' +
    '<button class="btn btn-outline btn-small reservation-delete-button" type="button" data-remove-customer>Excluir do cadastro</button></div></form>' +
    '<h4>Reservas</h4>' + history + '</details>';
}

function renderList(host) {
  const list = searchCustomers(customers, host.querySelector("#customerSearch").value);
  host.querySelector("#customerCount").textContent = plural(list.length, "cliente", "clientes");
  host.querySelector("#customerList").innerHTML = list.length ? list.map(customerRow).join("")
    : '<p class="muted">' + (customers.length ? "Nenhum cliente encontrado." : "Os clientes aparecem aqui quando chega um pedido pelo site ou quando você cadastra uma reserva com WhatsApp.") + '</p>';
}
function setMessage(host, text, isError = false) {
  const el = host.querySelector("#customerStatus");
  el.textContent = text;
  el.className = isError ? "form-error" : "muted";
}
async function saveCustomer(host, key, form) {
  const { error, data } = validateCustomer(Object.fromEntries(new FormData(form)));
  if (error) { setMessage(host, error, true); return; }
  await setDoc(doc(db, "customers", key), { ...data, phone: key, updatedAt: serverTimestamp(), updatedBy: auth.currentUser.uid }, { merge: true });
  await loadCustomers(true);
  renderList(host);
  setMessage(host, "Cadastro de " + data.name + " salvo.");
}
async function removeCustomer(host, key) {
  const item = customers.find(entry => entry.key === key);
  if (!item || !confirm("Excluir " + item.name + " do cadastro de clientes? As reservas continuam na lista do dia. Se a pessoa reservar de novo, ela volta ao cadastro.")) return;
  // Sem merge: apaga nome, aniversário e observações; fica só a data da exclusão.
  await setDoc(doc(db, "customers", key), { removedAt: serverTimestamp(), updatedAt: serverTimestamp(), updatedBy: auth.currentUser.uid });
  await loadCustomers(true);
  renderList(host);
  setMessage(host, item.name + " saiu do cadastro.");
}

// Página própria, aberta pelo menu lateral (a aba Clientes de Reservas mostra a mesma lista).
export function renderCustomersPage(container) {
  container.innerHTML = '<div class="welcome-row"><div><div class="eyebrow">CADASTRO</div><h1>Clientes</h1><p class="muted">' + INTRO + '</p></div><span class="demo-tag">ACESSO ADMINISTRATIVO</span></div><section></section>';
  return openCustomers(container.querySelector("section"), false);
}

export async function openCustomers(host, heading = true) {
  if (!host.dataset.ready) {
    host.dataset.ready = "1";
    host.innerHTML = '<div class="panel">' + (heading ? '<div class="panel-heading"><div><div class="eyebrow">CADASTRO</div><h2>Clientes</h2><p class="muted">' + INTRO + '</p></div></div>' : '') +
      '<label class="customer-search">Buscar por nome ou telefone<input id="customerSearch" type="search" autocomplete="off"></label>' +
      '<p class="muted"><span id="customerCount"></span></p><p class="muted" id="customerStatus" role="status"></p><div id="customerList"></div></div>';
    host.querySelector("#customerSearch").addEventListener("input", () => renderList(host));
    host.addEventListener("submit", async event => {
      event.preventDefault();
      const button = event.target.querySelector("button[type=submit]");
      button.disabled = true;
      try { await saveCustomer(host, event.target.closest("[data-customer]").dataset.customer, event.target); }
      catch (error) { console.error(error); setMessage(host, "Não foi possível salvar: " + error.message, true); }
      finally { button.disabled = false; }
    });
    host.addEventListener("click", async event => {
      const button = event.target.closest("[data-remove-customer]");
      if (!button) return;
      try { await removeCustomer(host, button.closest("[data-customer]").dataset.customer); }
      catch (error) { console.error(error); setMessage(host, "Não foi possível excluir: " + error.message, true); }
    });
  }
  setMessage(host, "Carregando clientes…");
  try { await loadCustomers(true); setMessage(host, ""); renderList(host); }
  catch (error) { console.error(error); setMessage(host, "Não foi possível carregar os clientes: " + error.message, true); }
}

// Reserva nova: sugere os nomes do cadastro e completa o WhatsApp ao escolher um.
export function bindCustomerAutofill(nameInput, phoneInput) {
  const list = document.createElement("datalist");
  list.id = "customerNames";
  nameInput.after(list);
  nameInput.setAttribute("list", list.id);
  nameInput.autocomplete = "off";
  nameInput.addEventListener("focus", async () => {
    try {
      const items = await loadCustomers();
      list.innerHTML = [...new Set(items.map(item => item.name))].map(name => '<option value="' + escapeHtml(name) + '"></option>').join("");
    } catch (error) { console.warn("RH Città — sugestões de clientes:", error?.code || error); }
  });
  let filled = "";
  nameInput.addEventListener("input", () => {
    // Só mexe no telefone vazio ou no que o próprio preenchimento colocou.
    if (phoneInput.value && phoneInput.value !== filled) return;
    const phone = phoneForName(customers, nameInput.value);
    filled = phone ? formatPhoneBR(phone) : "";
    phoneInput.value = filled;
  });
}
export function forgetCustomers() { loading = null; }
