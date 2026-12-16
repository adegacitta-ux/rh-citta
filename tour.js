import { auth } from "./firebase.js";

const VERSION = "2";
const STORAGE_PREFIX = "rhCittaGuidedTour:";
let active = false;
let stepIndex = 0;
let steps = [];
let currentTarget = null;
let root = null;
let paintToken = 0;

function storageKey() {
  return STORAGE_PREFIX + (auth.currentUser?.uid || "local");
}
function completed() {
  try { return localStorage.getItem(storageKey()) === VERSION; } catch { return false; }
}
function markCompleted() {
  try { localStorage.setItem(storageKey(), VERSION); } catch {}
}
function hasTab(id) {
  return !!document.querySelector(`[data-emp-tab="${id}"]`);
}
function availableSteps() {
  const items = [
    { id: "ponto", tab: "ponto", selector: "#employeeClockActions .emp-clock-btn, #employeeClockActions button", title: "Registrar ponto", text: "Este é o botão para registrar sua entrada ou saída. A marcação só é liberada quando você está dentro da área permitida do Città." },
    { id: "checklist", tab: "checklist", selector: "#employeeChecklist", title: "Checklist", text: "Aqui aparecem as tarefas da sua função. Toque em cada tarefa para marcar o que já foi concluído.", requiresTab: "checklist" },
    { id: "ganhos", tab: "ganhos", selector: "#employeeEarnings", title: "Seus ganhos", text: "Nesta tela você acompanha os valores dos dias trabalhados, pagamentos e informações disponíveis para sua conta." },
    { id: "agenda", tab: "agenda", selector: '[data-emp-view="agenda"]', title: "Agenda e escalas", text: "Aqui você consulta suas escalas, responde às convocações e informa quando não poderá trabalhar." },
    { id: "mais", selector: "[data-emp-more]", title: "Menu Mais", text: "Toque aqui para abrir as outras áreas do RH Città, como Academia, Boas-vindas e outras opções liberadas para você." },
    { id: "mais-opcoes", openMore: true, selector: "#employeeMoreSheet [data-emp-tab]", title: "Outras áreas", text: "Estas são as opções adicionais disponíveis para sua conta. A lista pode variar conforme as permissões liberadas pelo RH." }
  ];
  return items.filter(item => !item.requiresTab || hasTab(item.requiresTab));
}
function ensureRoot() {
  if (root) return root;
  root = document.createElement("div");
  root.className = "rh-tour";
  root.innerHTML = `
    <div class="rh-tour-scrim" aria-hidden="true"></div>
    <section class="rh-tour-card" role="dialog" aria-modal="true" aria-labelledby="rhTourTitle">
      <div class="rh-tour-top"><span class="rh-tour-kicker">CONHEÇA O RH CITTÀ</span><button type="button" class="rh-tour-close" data-tour-close aria-label="Fechar tour">×</button></div>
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
  return root;
}
function onKeydown(event) {
  if (!active) return;
  if (event.key === "Escape") finish();
  if (event.key === "ArrowRight") move(1);
  if (event.key === "ArrowLeft") move(-1);
}
function clearSpotlight() {
  currentTarget?.classList.remove("rh-tour-spotlight");
  currentTarget = null;
}
function delay(ms) {
  return new Promise(resolve => window.setTimeout(resolve, ms));
}
async function waitForTarget(selector, attempts = 16) {
  for (let i = 0; i < attempts; i++) {
    const target = document.querySelector(selector);
    if (target && target.getClientRects().length) return target;
    await delay(150);
  }
  return null;
}
async function navigateToStep(item) {
  if (item.tab) {
    const visible = document.querySelector(`[data-emp-view="${item.tab}"]:not([hidden])`);
    if (!visible) {
      let tabButton = document.querySelector(`[data-emp-tab="${item.tab}"]`);
      if (tabButton && tabButton.closest("#employeeMoreSheet")) {
        const moreButton = document.querySelector("[data-emp-more]");
        if (moreButton && document.getElementById("employeeMoreSheet")?.hidden) {
          moreButton.click();
          await delay(120);
        }
        tabButton = document.querySelector(`#employeeMoreSheet [data-emp-tab="${item.tab}"]`);
      }
      tabButton?.click();
      await delay(280);
    }
  }
  if (item.openMore) {
    const sheet = document.getElementById("employeeMoreSheet");
    if (sheet?.hidden) {
      document.querySelector("[data-emp-more]")?.click();
      await delay(160);
    }
  }
}
async function paint() {
  if (!active || !steps.length) return;
  const token = ++paintToken;
  clearSpotlight();
  const item = steps[stepIndex];
  await navigateToStep(item);
  if (!active || token !== paintToken) return;
  currentTarget = await waitForTarget(item.selector);
  if (!active || token !== paintToken) return;
  if (!currentTarget) {
    move(1);
    return;
  }
  currentTarget.classList.add("rh-tour-spotlight");
  currentTarget.scrollIntoView?.({ block: "center", inline: "nearest", behavior: "smooth" });
  const card = root.querySelector(".rh-tour-card");
  card.querySelector(".rh-tour-count").textContent = `ETAPA ${stepIndex + 1} DE ${steps.length}`;
  card.querySelector("h2").textContent = item.title;
  card.querySelector(".rh-tour-copy").textContent = item.text;
  card.querySelector(".rh-tour-progress span").style.width = `${((stepIndex + 1) / steps.length) * 100}%`;
  card.querySelector("[data-tour-prev]").disabled = stepIndex === 0;
  card.querySelector("[data-tour-next]").textContent = stepIndex === steps.length - 1 ? "Concluir" : "Próximo";
}
function start() {
  if (active) return;
  steps = availableSteps();
  if (!steps.length) return;
  active = true;
  stepIndex = 0;
  ensureRoot().hidden = false;
  document.body.classList.add("rh-tour-open");
  paint();
}
function move(direction) {
  if (!active) return;
  const next = stepIndex + direction;
  if (next < 0) return;
  if (next >= steps.length) { finish(); return; }
  stepIndex = next;
  paint();
}
function finish() {
  if (!active) return;
  active = false;
  paintToken++;
  clearSpotlight();
  if (root) root.hidden = true;
  document.body.classList.remove("rh-tour-open");
  markCompleted();
}
function install(app) {
  if (app.dataset.guidedTourInstalled === "2") return;
  app.dataset.guidedTourInstalled = "2";
  const sheet = app.querySelector("#employeeMoreSheet");
  if (sheet && !sheet.querySelector("[data-guided-tour-start]")) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "rh-tour-restart";
    button.dataset.guidedTourStart = "";
    button.textContent = "ⓘ Ver tour guiado novamente";
    sheet.appendChild(button);
  }
  app.addEventListener("click", event => {
    if (event.target.closest("[data-guided-tour-start]")) {
      event.preventDefault();
      event.stopPropagation();
      app.querySelector("#employeeMoreSheet")?.setAttribute("hidden", "");
      app.querySelector("[data-emp-more]")?.setAttribute("aria-expanded", "false");
      start();
    }
  });
  if (!completed()) window.setTimeout(() => {
    if (document.querySelector(".emp-app") === app) start();
  }, 650);
}
const observer = new MutationObserver(() => {
  const app = document.querySelector(".emp-app");
  if (app) install(app);
});
observer.observe(document.body, { childList: true, subtree: true });
if (document.querySelector(".emp-app")) install(document.querySelector(".emp-app"));
