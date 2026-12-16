import { auth } from "./firebase.js";

const VERSION = "3";
const STORAGE_PREFIX = "rhCittaGuidedTour:";
let active = false;
let stepIndex = 0;
let steps = [];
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
    { tab: "ponto", selector: "#employeeClockActions .emp-clock-btn, #employeeClockActions button", title: "Ponto", text: "Aqui você registra sua entrada ou saída e consulta seus últimos registros. A marcação só funciona dentro da área permitida do Città." },
    { tab: "checklist", selector: "#employeeChecklist .ck-item .ck-check", title: "Checklist", text: "As tarefas do seu turno aparecem aqui. Toque no quadrado de uma tarefa depois de concluí-la. O RH confere e aprova o XP.", requiresTab: "checklist" },
    { tab: "ganhos", selector: "#employeeEarnings .emp-card, #employeeEarnings > *", title: "Seus ganhos", text: "Acompanhe os valores dos dias trabalhados e consulte os pagamentos disponíveis para sua conta." },
    { tab: "agenda", selector: "#myShifts, #myCalendar, [data-emp-view='agenda'] .emp-card", title: "Agenda", text: "Confira suas escalas, responda às convocações e informe os dias em que não poderá trabalhar." },
    { selector: "[data-emp-more]", title: "Menu Mais", text: "As outras áreas do RH ficam reunidas neste menu. Toque em Mais para abrir as opções disponíveis para sua conta." },
    { openMore: true, selector: "#employeeMoreSheet [data-emp-tab]", title: "Outras opções", text: "Aqui você encontra recursos como Boas-vindas, Academia Città e outras áreas liberadas pelo RH." }
  ];
  return items.filter(item => !item.requiresTab || hasTab(item.requiresTab));
}
function ensureRoot() {
  if (root) return root;
  root = document.createElement("div");
  root.id = "rh-guided-tour";
  root.className = "rh-tour";
  root.innerHTML = `
    <div class="rh-tour-backdrop" aria-hidden="true"></div>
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
  return root;
}
function onKeydown(event) {
  if (!active) return;
  if (event.key === "Escape") finish();
  if (event.key === "ArrowRight") move(1);
  if (event.key === "ArrowLeft") move(-1);
}
function delay(ms) {
  return new Promise(resolve => window.setTimeout(resolve, ms));
}
async function navigateToStep(item) {
  if (item.tab) {
    const visible = document.querySelector(`[data-emp-view="${item.tab}"]:not([hidden])`);
    if (!visible) {
      let button = document.querySelector(`[data-emp-tab="${item.tab}"]`);
      if (button?.closest("#employeeMoreSheet")) {
        const more = document.querySelector("[data-emp-more]");
        if (more && document.getElementById("employeeMoreSheet")?.hidden) {
          more.click();
          await delay(120);
        }
        button = document.querySelector(`#employeeMoreSheet [data-emp-tab="${item.tab}"]`);
      }
      button?.click();
      await delay(350);
    }
  }
  if (item.openMore) {
    const sheet = document.getElementById("employeeMoreSheet");
    if (sheet?.hidden) {
      document.querySelector("[data-emp-more]")?.click();
      await delay(180);
    }
  }
}
async function findVisibleTarget(selector) {
  for (let i = 0; i < 18; i++) {
    const target = document.querySelector(selector);
    if (target && target.getClientRects().length) return target;
    await delay(120);
  }
  return null;
}
async function paint() {
  if (!active || !steps.length) return;
  const token = ++paintToken;
  const item = steps[stepIndex];
  await navigateToStep(item);
  if (!active || token !== paintToken) return;
  const target = await findVisibleTarget(item.selector);
  if (!active || token !== paintToken) return;
  // Nunca destaca um painel inteiro: apenas leva o elemento relevante à área visível.
  if (target) target.scrollIntoView?.({ block: "center", inline: "nearest", behavior: "smooth" });
  const card = root.querySelector(".rh-tour-dialog");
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
  if (root) root.hidden = true;
  document.body.classList.remove("rh-tour-open");
  markCompleted();
}
function install(app) {
  if (app.dataset.guidedTourInstalled === "3") return;
  app.dataset.guidedTourInstalled = "3";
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
  }, 700);
}
const observer = new MutationObserver(() => {
  const app = document.querySelector(".emp-app");
  if (app) install(app);
});
observer.observe(document.body, { childList: true, subtree: true });
if (document.querySelector(".emp-app")) install(document.querySelector(".emp-app"));
