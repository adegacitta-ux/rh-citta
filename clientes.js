// Aba Clientes da tela Reservas (só gestão). Regras puras em clientes.mjs; documentação em docs/RESERVAS-AGENDA.md.
import { auth, db } from "./firebase.js";
import { collection, doc, deleteField, documentId, getDocs, setDoc, updateDoc, serverTimestamp, query, where } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { withAgendaGuests, attendanceOf, canMarkAttendance, buildCustomers, customerKey, findCustomer, searchCustomers, phoneForName, validateCustomer, formatBirthday, historyStart, upcomingBirthdays, birthdayMessage, BIRTHDAY_DAYS, followUps, followUpMessage, followUpDates, followUpRestStart, FOLLOWUP_DAYS } from "./clientes.mjs?v=20261223-avisosalvo1";
import { formatPhoneBR, whatsappLink, messageLink, formatDateBR, saoPauloToday } from "./reservas-publico.mjs?v=20261221-manualwhats1";

const STATUS = { pending: "a confirmar", confirmed: "confirmada", arrived: "compareceu", cancelled: "cancelada", released: "liberada" };
const INTRO = "Montado sozinho com os pedidos do site e as reservas do RH que têm WhatsApp. Só a gestão vê.";
const ATTENDANCE = { came: "veio", no_show: "não veio" };
let customers = [];
let loading = null;
// Cadastro aberto a partir de uma reserva: { name, phone, beforeNotice, onBack, onSave }. null = lista completa.
// onSave({ name, phone }) leva o que mudou para a reserva e devolve true se ela foi alterada.
let focus = null;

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
function customerRow(item, open = false) {
  const summary = [
    item.visits ? plural(item.visits, "visita", "visitas") + ", última em " + formatDateBR(item.lastDate) : "Nenhuma visita ainda",
    item.missed ? plural(item.missed, "falta", "faltas") : "",
    item.nextDate ? "próxima: " + formatDateBR(item.nextDate) : "",
    item.birthday ? "🎂 " + formatBirthday(item.birthday) : ""
  ].filter(Boolean).join(" · ");
  const history = item.history.length
    ? '<ul class="customer-history">' + item.history.slice(0, 10).map(r => '<li><span>' + escapeHtml(formatDateBR(r.date)) + '</span><span>' + (Number(r.people) || "?") + ' pess. · ' + escapeHtml(historyState(r)) + '</span></li>').join("") + '</ul>'
    : '<p class="muted">Sem reservas nos últimos 12 meses.</p>';
  return '<details class="customer-row" data-customer="' + escapeHtml(item.key) + '"' + (open ? ' open' : '') + '><summary><span><b>' + escapeHtml(item.name) + '</b><small>' + escapeHtml(formatPhoneBR(item.key)) + '</small><small>' + escapeHtml(summary) + '</small>' +
    (item.notes ? '<small class="customer-notes">' + escapeHtml(item.notes) + '</small>' : '') + '</span></summary>' +
    '<form class="customer-form"><label>Nome<input name="name" maxlength="80" required value="' + escapeHtml(item.name) + '"></label>' +
    '<label>Aniversário (dia/mês)<input name="birthday" maxlength="5" placeholder="05/03" value="' + escapeHtml(formatBirthday(item.birthday)) + '"></label>' +
    '<label class="wide">Observações<textarea name="notes" maxlength="300" rows="2" placeholder="Ex.: prefere mesa na área externa">' + escapeHtml(item.notes) + '</textarea></label>' +
    '<div class="reservation-row-actions wide"><button class="btn btn-dark btn-small" type="submit">Salvar</button>' +
    '<a class="btn btn-outline btn-small" href="' + escapeHtml(whatsappLink(item.key)) + '" target="_blank" rel="noopener">💬 WhatsApp</a>' +
    '<button class="btn btn-outline btn-small reservation-delete-button" type="button" data-remove-customer>Excluir do cadastro</button></div></form>' +
    '<h4>Reservas</h4>' + history + '</details>';
}

// Aniversários de hoje (com a mensagem pronta) e dos próximos dias. Nada é enviado sozinho.
function renderBirthdays(host) {
  const list = upcomingBirthdays(customers, saoPauloToday());
  const row = item => {
    const when = item.daysLeft === 0 ? "Hoje" : formatBirthday(item.birthday) + (item.daysLeft === 1 ? " · amanhã" : " · em " + item.daysLeft + " dias");
    return '<li' + (item.daysLeft === 0 ? ' class="is-today"' : '') + '><span><b>' + escapeHtml(item.name) + '</b><small>' + when + '</small></span>' +
      (item.daysLeft === 0 ? '<a class="btn btn-dark btn-small" href="' + escapeHtml(messageLink(item.key, birthdayMessage(item.name))) + '" target="_blank" rel="noopener" aria-label="' + escapeHtml("Dar parabéns a " + item.name + " pelo WhatsApp") + '">💬 Dar parabéns</a>' : '') + '</li>';
  };
  host.querySelector("#customerBirthdays").innerHTML = '<h3>🎂 Aniversários</h3>' + (list.length
    ? '<ul>' + list.map(row).join("") + '</ul>' + (list[0].daysLeft === 0 ? '<p class="muted">O WhatsApp abre com a mensagem pronta. Você confere e envia.</p>' : '')
    : '<p class="muted">Nenhum nos próximos ' + BIRTHDAY_DAYS + ' dias. Para aparecer aqui, abra o cliente e preencha o aniversário.</p>');
}
// Quem veio nos últimos dias: agradecer e pedir a opinião. O toque abre o WhatsApp e guarda que o pedido foi aberto.
function renderFollowUps(host) {
  const list = followUps(customers, saoPauloToday());
  const row = item => '<li><span><b>' + escapeHtml(item.name) + '</b><small>' + (item.asked ? "✓ Pedido aberto no WhatsApp" : "Veio " + escapeHtml(formatDateBR(item.date))) + '</small></span>' +
    (item.asked
      ? '<button class="btn btn-outline btn-small" type="button" data-feedback-undo="' + escapeHtml(item.reservationId) + '" aria-label="' + escapeHtml("Desfazer: não enviei para " + item.name) + '">Não enviei</button>'
      : '<a class="btn btn-dark btn-small" data-feedback-ask="' + escapeHtml(item.reservationId) + '" href="' + escapeHtml(messageLink(item.key, followUpMessage(item.name, item.date))) + '" target="_blank" rel="noopener" aria-label="' + escapeHtml("Pedir a opinião de " + item.name + " pelo WhatsApp") + '">💬 Pedir opinião</a>') + '</li>';
  host.querySelector("#customerFollowUps").innerHTML = '<h3>💬 Depois da visita</h3>' + (list.length
    ? '<ul>' + list.map(row).join("") + '</ul><p class="muted">O WhatsApp abre com a mensagem pronta. Você confere e envia. Peça a todos, não só a quem gostou: é regra do Google.</p>'
    : '<p class="muted">Ninguém para agradecer agora. Quem for marcado como “Veio” na lista do dia aparece aqui no dia seguinte, por ' + FOLLOWUP_DAYS + ' dias.</p>');
}
async function setFeedbackAsked(host, id, asked) {
  const item = customers.flatMap(customer => customer.history).find(reservation => reservation.id === id);
  if (!item) return;
  const before = item.feedbackAskedAt;
  item.feedbackAskedAt = asked ? new Date() : null;
  renderFollowUps(host);
  try {
    const change = asked
      ? { feedbackAskedAt: serverTimestamp(), feedbackAskedBy: auth.currentUser.uid }
      : { feedbackAskedAt: deleteField(), feedbackAskedBy: deleteField() };
    // Grupo da agenda: guarda no próprio grupo. A data também vai na reserva, só para a busca da tela Hoje achá-la.
    if (item.guestKey) await setDoc(doc(db, "reservations", item.reservationId), { guestInfo: { [item.guestKey]: change }, ...(asked ? { feedbackAskedAt: serverTimestamp() } : {}) }, { merge: true });
    else await updateDoc(doc(db, "reservations", id), change);
    setMessage(host, "");
  } catch (error) { item.feedbackAskedAt = before; renderFollowUps(host); throw error; }
}
// Tela Hoje: lê só as visitas dos últimos dias, os pedidos já feitos e o cadastro de quem veio.
export async function loadFollowUps() {
  const today = saoPauloToday(), read = snap => snap.docs.map(item => ({ ...item.data(), id: item.id }));
  const visits = read(await getDocs(query(collection(db, "reservations"), where("date", "in", followUpDates(today)))));
  const keys = [...new Set(withAgendaGuests(visits).filter(item => attendanceOf(item) === "came").map(item => customerKey(item.phone)).filter(Boolean))];
  if (!keys.length) return [];
  const groups = [];
  for (let i = 0; i < keys.length; i += 30) groups.push(keys.slice(i, i + 30));
  const [asked, ...profiles] = await Promise.all([
    getDocs(query(collection(db, "reservations"), where("feedbackAskedAt", ">", followUpRestStart()))),
    ...groups.map(group => getDocs(query(collection(db, "customers"), where(documentId(), "in", group))))
  ]);
  const reservations = new Map([...visits, ...read(asked)].map(item => [item.id, item]));
  return followUps(buildCustomers([...reservations.values()], profiles.flatMap(read), today), today);
}
function renderList(host) {
  const list = searchCustomers(customers, host.querySelector("#customerSearch").value);
  host.querySelector("#customerCount").textContent = plural(list.length, "cliente", "clientes");
  host.querySelector("#customerList").innerHTML = list.length ? list.map(item => customerRow(item)).join("")
    : '<p class="muted">' + (customers.length ? "Nenhum cliente encontrado." : "Os clientes aparecem aqui quando chega um pedido pelo site ou quando você cadastra uma reserva com WhatsApp.") + '</p>';
}
function newCustomerForm(contact) {
  return '<h3>Novo cadastro</h3>' +
    (contact.beforeNotice ? '<p class="rv-admin-warn">Este pedido foi feito quando o site prometia usar os dados só para a reserva. Pergunte ao cliente antes de salvar no cadastro.</p>' : '') +
    '<form class="customer-form" data-new-customer><label>Nome<input name="name" maxlength="80" required value="' + escapeHtml(contact.name) + '"></label>' +
    '<label>WhatsApp com DDD<input name="phone" type="tel" inputmode="tel" maxlength="20" required placeholder="(19) 99999-9999" value="' + escapeHtml(formatPhoneBR(contact.phone)) + '"></label>' +
    '<label>Aniversário (dia/mês)<input name="birthday" maxlength="5" placeholder="05/03"></label>' +
    '<label class="wide">Observações<textarea name="notes" maxlength="300" rows="2" placeholder="Ex.: prefere mesa na área externa"></textarea></label>' +
    '<div class="reservation-row-actions wide"><button class="btn btn-dark btn-small" type="submit">Salvar cadastro</button></div></form>';
}
// Mostra só o cliente da reserva (ou o cadastro novo já preenchido); sem foco, mostra a lista.
function render(host) {
  const box = host.querySelector("#customerFocus");
  box.hidden = !focus;
  host.querySelector("#customerBrowse").hidden = Boolean(focus);
  if (!focus) { box.innerHTML = ""; renderFollowUps(host); renderBirthdays(host); renderList(host); return; }
  const { customer, byName } = focus.isNew ? { customer: null, byName: false } : findCustomer(customers, focus);
  box.innerHTML = '<button class="btn btn-outline btn-small" type="button" data-customer-back>‹ Voltar às reservas</button>' +
    (customer
      ? (byName ? '<p class="rv-admin-warn">Encontrado pelo nome, porque a reserva não tem WhatsApp. Ao salvar, o número do cadastro vai para a reserva. <button class="text-button" type="button" data-customer-new>É outra pessoa</button></p>' : '') + customerRow(customer, true)
      : newCustomerForm(focus));
}
function setMessage(host, text, isError = false) {
  const el = host.querySelector("#customerStatus");
  el.textContent = text;
  el.className = isError ? "form-error" : "muted";
}
// Aviso flutuante: no celular o texto do topo fica fora da tela na hora de salvar. O leitor de tela já lê o do topo.
let toastTimer = 0;
function notify(host, text, isError = false) {
  setMessage(host, text, isError);
  document.querySelector(".customer-toast")?.remove();
  clearTimeout(toastTimer);
  const el = document.createElement("div");
  el.className = "customer-toast" + (isError ? " is-error" : "");
  el.setAttribute("aria-hidden", "true");
  el.textContent = (isError ? "⚠ " : "✓ ") + text;
  document.body.appendChild(el);
  toastTimer = setTimeout(() => el.remove(), isError ? 6000 : 4000);
}
// Nome só vai para a reserva se a gestão mudou no formulário (a reserva pode estar em nome de outra pessoa do grupo).
async function saveCustomer(host, key, form, isNew = false) {
  const { error, data } = validateCustomer(Object.fromEntries(new FormData(form)));
  if (error) { notify(host, error, true); return; }
  const renamed = data.name !== form.elements.name.defaultValue.trim();
  const linked = focus?.onSave ? await focus.onSave({ phone: key, name: renamed ? data.name : "" }) : false;
  if (focus) focus = { ...focus, phone: key, isNew: false };
  await setDoc(doc(db, "customers", key), { ...data, phone: key, updatedAt: serverTimestamp(), updatedBy: auth.currentUser.uid }, { merge: true });
  await loadCustomers(true);
  render(host);
  notify(host, "Cadastro de " + data.name + (isNew ? " salvo." : " atualizado.") + (linked ? " A reserva também foi atualizada." : ""));
}
async function createCustomer(host, form) {
  const fields = Object.fromEntries(new FormData(form));
  const key = customerKey(fields.phone);
  if (!key) { notify(host, "Informe um WhatsApp com DDD.", true); return; }
  await loadCustomers(true);
  const existing = customers.find(item => item.key === key);
  if (existing) {
    // Não troca os dados de quem já está cadastrado: liga a reserva a ele e abre o cadastro para conferir.
    const linked = focus.onSave ? await focus.onSave({ phone: key, name: existing.name }) : false;
    if (linked) await loadCustomers(true);
    focus = { ...focus, phone: key, isNew: false };
    render(host);
    notify(host, "Este WhatsApp já é de " + existing.name + (linked ? ". A reserva foi ligada a esse cadastro." : ". Confira o cadastro."));
    return;
  }
  await saveCustomer(host, key, form, true);
}
async function removeCustomer(host, key) {
  const item = customers.find(entry => entry.key === key);
  if (!item || !confirm("Excluir " + item.name + " do cadastro de clientes? As reservas continuam na lista do dia. Se a pessoa reservar de novo, ela volta ao cadastro.")) return;
  // Sem merge: apaga nome, aniversário e observações; fica só a data da exclusão.
  await setDoc(doc(db, "customers", key), { removedAt: serverTimestamp(), updatedAt: serverTimestamp(), updatedBy: auth.currentUser.uid });
  await loadCustomers(true);
  focus = null;
  render(host);
  notify(host, item.name + " saiu do cadastro.");
}

// Página própria, aberta pelo menu lateral (a aba Clientes de Reservas mostra a mesma lista).
export function renderCustomersPage(container) {
  container.innerHTML = '<div class="welcome-row"><div><div class="eyebrow">CADASTRO</div><h1>Clientes</h1><p class="muted">' + INTRO + '</p></div><span class="demo-tag">ACESSO ADMINISTRATIVO</span></div><section></section>';
  return openCustomers(container.querySelector("section"), false);
}

// contact: quem abrir a partir de uma reserva (ver `focus`); sem ele, abre a lista completa.
export async function openCustomers(host, heading = true, contact = null) {
  focus = contact;
  if (!host.dataset.ready) {
    host.dataset.ready = "1";
    host.innerHTML = '<div class="panel">' + (heading ? '<div class="panel-heading"><div><div class="eyebrow">CADASTRO</div><h2>Clientes</h2><p class="muted">' + INTRO + '</p></div></div>' : '') +
      '<p class="muted" id="customerStatus" role="status"></p><div id="customerFocus" class="customer-focus" hidden></div>' +
      '<div id="customerBrowse"><section id="customerFollowUps" class="customer-birthdays"></section><section id="customerBirthdays" class="customer-birthdays"></section><label class="customer-search">Buscar por nome ou telefone<input id="customerSearch" type="search" autocomplete="off"></label>' +
      '<p class="muted"><span id="customerCount"></span></p><div id="customerList"></div></div></div>';
    host.querySelector("#customerSearch").addEventListener("input", () => renderList(host));
    host.addEventListener("submit", async event => {
      event.preventDefault();
      const button = event.target.querySelector("button[type=submit]");
      if (navigator.onLine === false) { notify(host, "Sem internet. Nada foi salvo. Tente de novo quando a conexão voltar.", true); return; }
      const label = button.textContent;
      button.disabled = true;
      button.textContent = "Salvando…";
      try {
        if (event.target.matches("[data-new-customer]")) await createCustomer(host, event.target);
        else await saveCustomer(host, event.target.closest("[data-customer]").dataset.customer, event.target);
      }
      catch (error) { console.error(error); notify(host, "Não foi possível salvar: " + error.message, true); }
      finally { button.disabled = false; button.textContent = label; }
    });
    host.addEventListener("click", async event => {
      if (event.target.closest("[data-customer-back]")) { focus?.onBack(); return; }
      if (event.target.closest("[data-customer-new]")) { focus = { ...focus, isNew: true }; setMessage(host, ""); render(host); return; }
      const ask = event.target.closest("[data-feedback-ask]"), undo = event.target.closest("[data-feedback-undo]");
      if (ask || undo) {
        // Espera o navegador seguir o link antes de trocar o botão.
        if (ask) await new Promise(resolve => setTimeout(resolve));
        try { await setFeedbackAsked(host, ask ? ask.dataset.feedbackAsk : undo.dataset.feedbackUndo, Boolean(ask)); }
        catch (error) { console.error(error); setMessage(host, "Não foi possível guardar o pedido de opinião: " + error.message, true); }
        return;
      }
      const button = event.target.closest("[data-remove-customer]");
      if (!button) return;
      try { await removeCustomer(host, button.closest("[data-customer]").dataset.customer); }
      catch (error) { console.error(error); notify(host, "Não foi possível excluir: " + error.message, true); }
    });
  }
  host.querySelector("#customerFocus").hidden = true;
  host.querySelector("#customerBrowse").hidden = Boolean(focus);
  setMessage(host, "Carregando clientes…");
  try { await loadCustomers(true); setMessage(host, ""); render(host); }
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
