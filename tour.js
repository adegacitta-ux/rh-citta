import { auth } from "./firebase.js";

const VERSION = "4";
const STORAGE_PREFIX = "rhCittaGuidedTour:";
let active = false;
let stepIndex = 0;
let steps = [];
let root = null;
let paintToken = 0;
let currentTarget = null;

function storageKey() { return STORAGE_PREFIX + (auth.currentUser?.uid || "local"); }
function completed() { try { return localStorage.getItem(storageKey()) === VERSION; } catch { return false; } }
function markCompleted() { try { localStorage.setItem(storageKey(), VERSION); } catch {} }
function hasTab(id) { return !!document.querySelector(`[data-emp-tab="${id}"]`); }

function availableSteps() {
  return [
    { tab: "ponto", selector: '[data-emp-tab="ponto"]', title: "Ponto", text: "Toque neste botão para abrir o Ponto. É aqui que você registra sua entrada e sua saída." },
    { tab: "checklist", selector: '[data-emp-tab="checklist"]', title: "Checklist", text: "Toque aqui para ver suas tarefas do turno. Quando terminar uma tarefa, marque o quadradinho ao lado dela.", requiresTab: "checklist" },
    { tab: "ganhos", selector: '[data-emp-tab="ganhos"]', title: "Seus ganhos", text: "Toque aqui para consultar os valores dos dias trabalhados e os pagamentos disponíveis." },
    { tab: "agenda", selector: '[data-emp-tab="agenda"]', title: "Agenda", text: "Toque aqui para consultar suas escalas e informar os dias em que não poderá trabalhar." },
    { selector: "[data-emp-more]", title: "Menu Mais", text: "Toque aqui para abrir as outras opções do RH Città." },
    { openMore: true, selector: "#employeeMoreSheet [data-emp-tab]", title: "Outras opções", text: "Neste menu ficam as outras áreas liberadas para você, como Academia Città e Boas-vindas." }
  ].filter(item => !item.requiresTab || hasTab(item.requiresTab));
}

function ensureRoot() {
  if (root) return root;
  root = document.createElement("div");
  root.id = "rh-guided-tour";
  root.className = "rh-tour";
  root.innerHTML = `
    <svg class="rh-tour-svg" aria-hidden="true" preserveAspectRatio="none">
      <path class="rh-tour-dim"></path>
      <rect class="rh-tour-ring" rx="13"></rect>
      <path class="rh-tour-arrow"></path>
      <path class="rh-tour-arrowhead"></path>
    </svg>
    <section class="rh-tour-dialog" role="dialog" aria-modal="true" aria-labelledby="rhTourTitle">
      <div class="rh-tour-header"><span class="rh-tour-kicker">GUIA DO RH CITTÀ</span><button type="button" class="rh-tour-close" data-tour-close aria-label="Fechar tour">×</button></div>
      <div class="rh-tour-progress" aria-hidden="true"><span></span></div>
      <p class="rh-tour-count"></p><h2 id="rhTourTitle"></h2><p class="rh-tour-copy"></p>
      <div class="rh-tour-actions"><button type="button" class="rh-tour-skip" data-tour-skip>Pular tour</button><div><button type="button" class="rh-tour-prev" data-tour-prev>Voltar</button><button type="button" class="rh-tour-next" data-tour-next>Próximo</button></div></div>
    </section>`;
  document.body.appendChild(root);
  root.addEventListener("click", event => {
    if (event.target.closest("[data-tour-close],[data-tour-skip]")) finish();
    if (event.target.closest("[data-tour-prev]")) move(-1);
    if (event.target.closest("[data-tour-next]")) move(1);
  });
  document.addEventListener("keydown", onKeydown);
  window.addEventListener("resize", onResize, { passive: true });
  return root;
}
function onKeydown(event) {
  if (!active) return;
  if (event.key === "Escape") finish();
  if (event.key === "ArrowRight") move(1);
  if (event.key === "ArrowLeft") move(-1);
}
function onResize() { if (active && currentTarget) positionSpotlight(currentTarget); }
function delay(ms) { return new Promise(resolve => window.setTimeout(resolve, ms)); }

async function navigateToStep(item) {
  if (item.tab) {
    const visible = document.querySelector(`[data-emp-view="${item.tab}"]:not([hidden])`);
    if (!visible) {
      let button = [...document.querySelectorAll(`[data-emp-tab="${item.tab}"]`)].find(el => !el.closest("#employeeMoreSheet"));
      if (!button) {
        const more = document.querySelector("[data-emp-more]");
        if (more && document.getElementById("employeeMoreSheet")?.hidden) { more.click(); await delay(160); }
        button = document.querySelector(`#employeeMoreSheet [data-emp-tab="${item.tab}"]`);
      }
      button?.click();
      await delay(350);
    }
  }
  if (item.openMore && document.getElementById("employeeMoreSheet")?.hidden) {
    document.querySelector("[data-emp-more]")?.click();
    await delay(180);
  }
}
async function findVisibleTarget(selector) {
  for (let i = 0; i < 20; i++) {
    const target = [...document.querySelectorAll(selector)].find(el => el.getClientRects().length && getComputedStyle(el).visibility !== "hidden");
    if (target) return target;
    await delay(120);
  }
  return null;
}
function roundedRectPath(x, y, w, h, r) {
  return `M ${x+r} ${y} H ${x+w-r} Q ${x+w} ${y} ${x+w} ${y+r} V ${y+h-r} Q ${x+w} ${y+h} ${x+w-r} ${y+h} H ${x+r} Q ${x} ${y+h} ${x} ${y+h-r} V ${y+r} Q ${x} ${y} ${x+r} ${y} Z`;
}
function positionSpotlight(target) {
  if (!active || !target || !root) return;
  const rect = target.getBoundingClientRect();
  const pad = 7;
  const x = Math.max(4, rect.left - pad), y = Math.max(4, rect.top - pad);
  const w = Math.min(window.innerWidth - x - 4, rect.width + pad * 2);
  const h = Math.min(window.innerHeight - y - 4, rect.height + pad * 2);
  const vw = window.innerWidth, vh = window.innerHeight;
  const svg = root.querySelector(".rh-tour-svg");
  svg.setAttribute("viewBox", `0 0 ${vw} ${vh}`);
  root.querySelector(".rh-tour-dim").setAttribute("d", `M0 0H${vw}V${vh}H0Z ${roundedRectPath(x,y,w,h,13)}`);
  const ring = root.querySelector(".rh-tour-ring");
  ring.setAttribute("x", x); ring.setAttribute("y", y); ring.setAttribute("width", w); ring.setAttribute("height", h);
  const dialog = root.querySelector(".rh-tour-dialog");
  const dialogHeight = Math.min(dialog.offsetHeight || 255, vh - 28);
  const targetIsLow = rect.top > vh * .52;
  const top = targetIsLow ? Math.max(12, Math.min(vh - dialogHeight - 20, vh * .06)) : null;
  if (targetIsLow) { dialog.style.top = `calc(env(safe-area-inset-top, 0px) + ${top}px)`; dialog.style.bottom = "auto"; }
  else { dialog.style.top = "auto"; dialog.style.bottom = `calc(env(safe-area-inset-bottom, 0px) + 18px)`; }
  const dRect = dialog.getBoundingClientRect();
  const startX = Math.max(dRect.left + 34, Math.min(dRect.right - 34, x + w/2));
  let path;
  let endX = x + w/2, endY;
  if (targetIsLow) {
    const startY = dRect.bottom + 5; endY = y - 7;
    path = `M ${startX} ${startY} C ${startX} ${startY+65}, ${endX} ${endY-85}, ${endX} ${endY}`;
  } else {
    const startY = dRect.top - 5; endY = y + h + 7;
    path = `M ${startX} ${startY} C ${startX} ${startY-65}, ${endX} ${endY+85}, ${endX} ${endY}`;
  }
  root.querySelector(".rh-tour-arrow").setAttribute("d", path);
  const angle = targetIsLow ? Math.PI/2 : -Math.PI/2;
  const len = 13, spread = .65;
  const ax = endX - len * Math.cos(angle-spread), ay = endY - len * Math.sin(angle-spread);
  const bx = endX - len * Math.cos(angle+spread), by = endY - len * Math.sin(angle+spread);
  root.querySelector(".rh-tour-arrowhead").setAttribute("d", `M ${ax} ${ay} L ${endX} ${endY} L ${bx} ${by}`);
}
async function paint() {
  if (!active || !steps.length) return;
  const token = ++paintToken, item = steps[stepIndex];
  await navigateToStep(item);
  if (!active || token !== paintToken) return;
  const target = await findVisibleTarget(item.selector);
  if (!active || token !== paintToken) return;
  currentTarget = target;
  if (target && !item.selector.includes("data-emp-tab") && !item.selector.includes("data-emp-more")) target.scrollIntoView?.({ block: "center", inline: "nearest", behavior: "smooth" });
  const card = root.querySelector(".rh-tour-dialog");
  card.querySelector(".rh-tour-count").textContent = `ETAPA ${stepIndex + 1} DE ${steps.length}`;
  card.querySelector("h2").textContent = item.title;
  card.querySelector(".rh-tour-copy").textContent = item.text;
  card.querySelector(".rh-tour-progress span").style.width = `${((stepIndex + 1) / steps.length) * 100}%`;
  card.querySelector("[data-tour-prev]").disabled = stepIndex === 0;
  card.querySelector("[data-tour-next]").textContent = stepIndex === steps.length - 1 ? "Concluir" : "Próximo";
  requestAnimationFrame(() => positionSpotlight(target));
}
function start() {
  if (active) return;
  steps = availableSteps();
  if (!steps.length) return;
  active = true; stepIndex = 0;
  ensureRoot().hidden = false;
  document.body.classList.add("rh-tour-open");
  paint();
}
function move(direction) {
  if (!active) return;
  const next = stepIndex + direction;
  if (next < 0) return;
  if (next >= steps.length) { finish(); return; }
  stepIndex = next; paint();
}
function finish() {
  if (!active) return;
  active = false; paintToken++; currentTarget = null;
  if (root) root.hidden = true;
  document.body.classList.remove("rh-tour-open");
  markCompleted();
}
function install(app) {
  if (app.dataset.guidedTourInstalled === "4") return;
  app.dataset.guidedTourInstalled = "4";
  const sheet = app.querySelector("#employeeMoreSheet");
  if (sheet && !sheet.querySelector("[data-guided-tour-start]")) {
    const button = document.createElement("button");
    button.type = "button"; button.className = "rh-tour-restart";
    button.dataset.guidedTourStart = "";
    button.textContent = "ⓘ Ver tour guiado novamente";
    sheet.appendChild(button);
  }
  app.addEventListener("click", event => {
    if (event.target.closest("[data-guided-tour-start]")) {
      event.preventDefault(); event.stopPropagation();
      app.querySelector("#employeeMoreSheet")?.setAttribute("hidden", "");
      app.querySelector("[data-emp-more]")?.setAttribute("aria-expanded", "false");
      start();
    }
  });
  if (!completed()) window.setTimeout(() => { if (document.querySelector(".emp-app") === app) start(); }, 700);
}
const observer = new MutationObserver(() => { const app = document.querySelector(".emp-app"); if (app) install(app); });
observer.observe(document.body, { childList: true, subtree: true });
if (document.querySelector(".emp-app")) install(document.querySelector(".emp-app"));
