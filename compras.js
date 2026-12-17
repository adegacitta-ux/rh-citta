// Lista de compras da equipe: o colaborador anota o que precisa comprar (Mais › Lista de compras)
// e o RH marca "Comprado" (menu Lista de compras). Mesma coleção dos itens faltantes da cozinha.
// Leituras: uma consulta dos itens em aberto + uma dos últimos 14 dias. Sem índice composto.
import { auth, db } from "./firebase.js";
import {
  collection, doc, getDocs, setDoc, updateDoc, serverTimestamp, Timestamp, query, where, arrayUnion
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { workDayKeyAt } from "./clock.mjs?v=20261210-noite1";
import { lastDays } from "./checklist.mjs?v=20261214-hist1";
import {
  SHOPPING_STATUS, SHOPPING_OPEN, SHOPPING_SOURCE, SHOPPING_BOUGHT_DAYS,
  cleanShoppingName, findOpenDuplicate, splitShopping, canRemove, shoppingText, buildAdminShoppingItem
} from "./compras.mjs?v=20261212-compras1";

const COL = "missing_items";

function esc(value = "") {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function toDate(ts) { return ts?.toDate ? ts.toDate() : ts instanceof Date ? ts : null; }
function whenLabel(ts) {
  const d = toDate(ts);
  if (!d) return "agora";
  const fmt = (o) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", ...o }).format(d);
  const day = fmt({ year: "numeric", month: "2-digit", day: "2-digit" });
  const today = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return (day === today ? "hoje" : fmt({ day: "2-digit", month: "2-digit" })) + " " + fmt({ hour: "2-digit", minute: "2-digit" });
}
function firstName(name) { return String(name || "").trim().split(/\s+/)[0] || "Equipe"; }
function logEntry(action) { return { action, by: auth.currentUser?.uid || "", at: Timestamp.now() }; }

async function loadShopping() {
  const today = workDayKeyAt(new Date());
  const [openSnap, recentSnap] = await Promise.all([
    getDocs(query(collection(db, COL), where("status", "in", SHOPPING_OPEN))),
    getDocs(query(collection(db, COL), where("workDay", "in", lastDays(today, SHOPPING_BOUGHT_DAYS)))),
  ]);
  return splitShopping([...openSnap.docs, ...recentSnap.docs].map((d) => ({ id: d.id, ...d.data() })));
}
function rulesError(e) {
  return e?.code === "permission-denied"
    ? '<p class="form-error">Sem permissão. O RH precisa publicar as regras novas do Firestore.</p>'
    : '<p class="form-error">Não foi possível carregar a lista. Tente de novo.</p>';
}
async function setStatus(id, status) {
  await updateDoc(doc(db, COL, id), { status, statusAt: serverTimestamp(), statusBy: auth.currentUser?.uid || "", updatedAt: serverTimestamp(), log: arrayUnion(logEntry(status)) });
}

// =====================================================================
// Colaborador
// =====================================================================
const me = { employeeId: null, name: "", list: { toBuy: [], bought: [] }, busy: false, msg: "" };

export function mountEmployeeShopping({ employeeId, profile }) {
  Object.assign(me, { employeeId, name: String(profile?.fullName || "").trim(), list: { toBuy: [], bought: [] }, msg: "" });
  const box = document.getElementById("employeeShopping");
  if (!box || box.dataset.bound) return;
  box.dataset.bound = "1";
  box.addEventListener("submit", onEmployeeSubmit);
  box.addEventListener("click", onEmployeeClick);
}

export async function refreshEmployeeShopping() {
  const box = document.getElementById("employeeShopping");
  if (!box) return;
  if (!box.querySelector(".shop-form")) renderEmployee();
  try { me.list = await loadShopping(); renderEmployee(); }
  catch (e) { console.error("RH Città - lista de compras:", e); box.querySelector(".shop-list-host").innerHTML = rulesError(e); }
}

function renderEmployee() {
  const box = document.getElementById("employeeShopping");
  if (!box) return;
  const { toBuy, bought } = me.list;
  const typed = box.querySelector(".shop-form input")?.value || "";
  box.innerHTML = `<form class="emp-card shop-form" autocomplete="off">
      <label class="shop-label" for="shopName">O que precisa comprar?</label>
      <div class="shop-add"><input id="shopName" name="name" maxlength="80" minlength="2" required placeholder="Ex.: 2 kg de limão" enterkeyhint="send"><button type="submit" class="shop-add-btn" aria-label="Adicionar à lista" ${me.busy ? "disabled" : ""}>+</button></div>
      <p class="shop-msg" role="status" ${me.msg ? "" : "hidden"}>${esc(me.msg)}</p>
    </form>
    <div class="shop-list-host">
      <div class="emp-card shop-card">
        <h3>Para comprar <span class="shop-count">${toBuy.length}</span></h3>
        ${toBuy.length ? `<ul class="shop-list">${toBuy.map((m) => `<li class="shop-item">
          <span class="shop-dot" aria-hidden="true"></span>
          <div><b>${esc(m.name)}</b><small>${esc(m.employeeId === me.employeeId ? "Você" : firstName(m.employeeName))} · ${esc(whenLabel(m.createdAt))}</small></div>
          <span class="ck-ms ck-ms-${esc(m.status)}">${esc(SHOPPING_STATUS[m.status] || "")}</span>
          ${canRemove(m, { employeeId: me.employeeId }) ? `<button type="button" class="shop-x" data-shop-remove="${esc(m.id)}" aria-label="Tirar da lista: ${esc(m.name)}">✕</button>` : ""}
        </li>`).join("")}</ul>` : '<p class="shop-empty">Nada para comprar agora. 👌</p>'}
      </div>
      ${bought.length ? `<details class="emp-card shop-bought"><summary>✓ Comprados nos últimos ${SHOPPING_BOUGHT_DAYS} dias (${bought.length})</summary><ul class="shop-list">${bought.map((m) => `<li class="shop-item is-bought"><span class="shop-dot" aria-hidden="true"></span><div><b>${esc(m.name)}</b><small>Comprado ${esc(whenLabel(m.statusAt))}</small></div></li>`).join("")}</ul></details>` : ""}
    </div>`;
  const input = box.querySelector(".shop-form input");
  if (input && typed) input.value = typed;
}

async function onEmployeeSubmit(event) {
  const form = event.target.closest(".shop-form");
  if (!form) return;
  event.preventDefault();
  const name = cleanShoppingName(form.elements.name.value);
  if (name.length < 2) { form.elements.name.focus(); return; }
  const dup = findOpenDuplicate(me.list.toBuy, name);
  if (dup) { me.msg = `"${dup.name}" já está na lista.`; form.elements.name.value = ""; renderEmployee(); return; }
  if (navigator.onLine === false) { me.msg = "Sem internet. Tente quando a conexão voltar."; renderEmployee(); return; }
  me.busy = true; me.msg = ""; renderEmployee();
  const data = { employeeId: me.employeeId, employeeName: me.name.slice(0, 100), name, workDay: workDayKeyAt(new Date()), turnSource: SHOPPING_SOURCE, status: "open", createdBy: auth.currentUser?.uid || null };
  try {
    const ref = doc(collection(db, COL));
    await setDoc(ref, { ...data, createdAt: serverTimestamp() });
    me.list.toBuy.push({ id: ref.id, ...data, createdAt: new Date() });
    me.msg = "Anotado! O RH já vê na lista.";
    const input = document.querySelector("#employeeShopping .shop-form input"); if (input) input.value = "";
  } catch (e) {
    console.error(e);
    me.msg = e?.code === "permission-denied" ? "Sem permissão. Avise o RH." : "Não foi possível anotar. Tente de novo.";
  }
  me.busy = false; renderEmployee();
  document.querySelector("#employeeShopping .shop-form input")?.focus();
}

async function onEmployeeClick(event) {
  const b = event.target.closest("[data-shop-remove]");
  if (!b) return;
  const item = me.list.toBuy.find((m) => m.id === b.dataset.shopRemove);
  if (!item || !confirm(`Tirar "${item.name}" da lista?`)) return;
  b.disabled = true;
  try {
    await setStatus(item.id, "cancelled");
    me.list.toBuy = me.list.toBuy.filter((m) => m.id !== item.id);
    me.msg = "Tirado da lista.";
  } catch (e) { console.error(e); me.msg = "Não deu para tirar (o RH já pode ter visto)."; }
  renderEmployee();
}

// =====================================================================
// RH
// =====================================================================
let admList = { toBuy: [], bought: [] };
const boundAdmin = new WeakSet();
let adminAddBusy = false;

export async function renderShoppingAdmin(content) {
  content.innerHTML = `<div class="welcome-row"><div><div class="eyebrow">EQUIPE</div><h1>Lista de compras</h1><p class="muted">O que a equipe anotou no celular (Mais › Lista de compras e conferência da cozinha).</p></div><div><button class="btn btn-outline" type="button" data-shop-reload>Atualizar</button></div></div>
    <div id="shopAdminBody"><p class="muted">Carregando…</p></div>`;
  if (!boundAdmin.has(content)) { boundAdmin.add(content); content.addEventListener("click", onAdminClick); content.addEventListener("submit", onAdminSubmit); }
  await loadAdmin();
}
async function loadAdmin() {
  const body = document.getElementById("shopAdminBody");
  if (!body) return;
  try { admList = await loadShopping(); }
  catch (e) { console.error(e); body.innerHTML = rulesError(e); return; }
  const { toBuy, bought } = admList;
  body.innerHTML = `<div class="panel shop-admin">
      <form class="shop-admin-form" autocomplete="off">
        <label class="shop-label" for="shopAdminName">Adicionar item pela Gestão</label>
        <div class="shop-add"><input id="shopAdminName" name="name" maxlength="80" minlength="2" required placeholder="Ex.: Gelo, limão, guardanapo" ${adminAddBusy ? "disabled" : ""}><button class="shop-add-btn" type="submit" aria-label="Adicionar item pela Gestão" ${adminAddBusy ? "disabled" : ""}>+</button></div>
        <p class="shop-msg shop-admin-msg" role="status" hidden></p>
      </form>
      <div class="panel-heading"><div><div class="eyebrow">PARA COMPRAR</div><h2>${toBuy.length} ${toBuy.length === 1 ? "item" : "itens"}</h2></div>${toBuy.length ? '<button class="btn btn-outline" type="button" data-shop-copy>Copiar lista</button>' : ""}</div>
      <p class="shop-copy-msg muted" role="status" hidden></p>
      ${toBuy.length ? toBuy.map((m) => `<div class="ck-review shop-row"><div><b>${esc(m.name)}</b><small>${esc(firstName(m.employeeName))} · ${esc(whenLabel(m.createdAt))}${m.turnSource === SHOPPING_SOURCE ? "" : " · conferência da cozinha"}</small></div>
        <div class="ck-review-actions"><span class="ck-ms ck-ms-${esc(m.status)}">${esc(SHOPPING_STATUS[m.status])}</span>
          <button type="button" class="btn btn-dark" data-shop-set="${esc(m.id)}" data-status="provided">✓ Comprado</button>
          <button type="button" class="text-button" data-shop-set="${esc(m.id)}" data-status="cancelled" data-confirm="Tirar da lista sem comprar?">Remover</button></div></div>`).join("") : '<p class="muted">Nada para comprar. 👌</p>'}
    </div>
    ${bought.length ? `<details class="panel shop-admin shop-bought"><summary>✓ Comprados nos últimos ${SHOPPING_BOUGHT_DAYS} dias (${bought.length})</summary>${bought.map((m) => `<div class="ck-review shop-row"><div><b>${esc(m.name)}</b><small>Pedido por ${esc(firstName(m.employeeName))} · comprado ${esc(whenLabel(m.statusAt))}</small></div><div class="ck-review-actions"><button type="button" class="text-button" data-shop-set="${esc(m.id)}" data-status="open">Desfazer</button></div></div>`).join("")}</details>` : ""}
    <details class="panel shop-admin"><summary>ⓘ Como funciona</summary><p class="muted">Qualquer pessoa da equipe anota no celular o que está faltando. Todos veem a mesma lista, então ninguém pede a mesma coisa duas vezes. Quando você comprar, toque em Comprado: o item sai da lista e fica em "Comprados" por ${SHOPPING_BOUGHT_DAYS} dias. Remover tira um pedido errado (fica guardado no histórico). Não é controle de estoque.</p></details>`;
}
async function onAdminSubmit(event) {
  const form = event.target.closest(".shop-admin-form");
  if (!form) return;
  event.preventDefault();
  const name = cleanShoppingName(form.elements.name.value);
  if (name.length < 2 || adminAddBusy) return;
  const duplicate = findOpenDuplicate(admList.toBuy, name);
  const msg = form.querySelector(".shop-admin-msg");
  if (duplicate) { if (msg) { msg.textContent = '"' + duplicate.name + '" já está na lista.'; msg.hidden = false; } form.elements.name.focus(); return; }
  if (navigator.onLine === false) { if (msg) { msg.textContent = "Sem internet. Tente quando a conexão voltar."; msg.hidden = false; } return; }
  adminAddBusy = true;
  const data = buildAdminShoppingItem({ name, workDay: workDayKeyAt(new Date()), uid: auth.currentUser?.uid });
  const button = form.querySelector('button[type="submit"]'); if (button) button.disabled = true;
  try {
    const ref = doc(collection(db, COL));
    await setDoc(ref, { ...data, createdAt: serverTimestamp() });
    adminAddBusy = false;
    await loadAdmin();
    const status = document.querySelector(".shop-admin-msg");
    if (status) { status.textContent = '"' + name + '" adicionado à lista compartilhada.'; status.hidden = false; }
    document.querySelector("#shopAdminName")?.focus();
  } catch (e) {
    console.error("RH Città - inclusão de item pela Gestão:", e);
    if (msg) { msg.textContent = e?.code === "permission-denied" ? "Sem permissão. Confira as regras do Firestore." : "Não foi possível adicionar. Tente novamente."; msg.hidden = false; }
    if (button) button.disabled = false;
  } finally { adminAddBusy = false; }
}

async function onAdminClick(event) {
  if (event.target.closest("[data-shop-reload]")) return loadAdmin();
  if (event.target.closest("[data-shop-copy]")) {
    const text = shoppingText(admList.toBuy);
    const msg = document.querySelector(".shop-copy-msg");
    try { await navigator.clipboard.writeText(text); if (msg) { msg.textContent = "Lista copiada. Cole no WhatsApp ou nas notas."; msg.hidden = false; } }
    catch { if (msg) { msg.textContent = text; msg.hidden = false; } }
    return;
  }
  const b = event.target.closest("[data-shop-set]");
  if (!b) return;
  if (b.dataset.confirm && !confirm(b.dataset.confirm)) return;
  b.disabled = true;
  try { await setStatus(b.dataset.shopSet, b.dataset.status); await loadAdmin(); }
  catch (e) { console.error(e); b.disabled = false; alert(e?.code === "permission-denied" ? "Sem permissão: publique as regras novas do Firestore." : "Não foi possível salvar."); }
}

// Contagem para o "Hoje" do RH (uma consulta).
export async function countShoppingOpen() {
  const snap = await getDocs(query(collection(db, COL), where("status", "in", SHOPPING_OPEN)));
  return snap.size;
}
