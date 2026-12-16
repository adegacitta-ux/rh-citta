import { auth } from "./firebase.js";

const VERSION = "1";
const STORAGE_PREFIX = "rhCittaGuidedTour:";
let active = false;
let stepIndex = 0;
let steps = [];
let currentTarget = null;
let root = null;

function storageKey() {
  return STORAGE_PREFIX + (auth.currentUser?.uid || "local");
}
function completed() {
  try { return localStorage.getItem(storageKey()) === VERSION; } catch { return false; }
}
function markCompleted() {
  try { localStorage.setItem(storageKey(), VERSION); } catch {}
}
function availableSteps() {
  const items = [
    { selector: '[data-emp-tab="ponto"]', title: "Ponto", text: "Aqui você registra sua entrada e saída e consulta os últimos registros. A marcação continua seguindo a regra de localização do Città." },
    { selector: '[data-emp-tab="checklist"]', title: "Checklist", text: "Consulte as tarefas disponíveis para sua função e marque o que já foi concluído." },
    { selector: '[data-emp-tab="ganhos"]', title: "Ganhos", text: "Acompanhe seus ganhos e os dias em aberto. Os valores ficam protegidos e podem ser exibidos quando você tocar para ver." },
    { selector: '[data-emp-tab="agenda"]', title: "Agenda", text: "Confira suas escalas, responda às convocações e informe os dias em que não poderá trabalhar." },
    { selector: '[data-emp-more]', title: "Mais opções", text: "As outras áreas ficam reunidas aqui, como Boas-vindas, Academia Città e recursos adicionais liberados para você." }
  ];
  return items.filter(item => document.querySelector(item.selector));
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
    if (event.target.closest("[data-tour-close],[data-tour-skip]")) finish(false);
    if (event.target.closest("[data-tour-prev]")) move(-1);
    if (event.target.closest("[data-tour-next]")) move(1);
  });
  document.addEventListener("keydown", onKeydown);
  return root;
}
function onKeydown(event) {
  if (!active) return;
  if (event.key === "Escape") finish(false);
  if (event.key === "ArrowRight") move(1);
  if (event.key === "ArrowLeft") move(-1);
}
function clearSpotlight() {
  currentTarget?.classList.remove("rh-tour-spotlight");
  currentTarget = null;
}
function paint() {
  if (!active || !steps.length) return;
  clearSpotlight();
  const item = steps[stepIndex];
  currentTarget = document.querySelector(item.selector);
  if (!currentTarget) { finish(false); return; }
  if (item.selector === '[data-emp-more]') {
    // Mantém o menu fechado para destacar o próprio botão Mais.
  }
  currentTarget.classList.add("rh-tour-spotlight");
  currentTarget.scrollIntoView?.({ block: "nearest", inline: "nearest", behavior: "smooth" });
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
  if (next >= steps.length) { finish(true); return; }
  stepIndex = next;
  paint();
}
function finish(wasCompleted) {
  if (!active) return;
  active = false;
  clearSpotlight();
  if (root) root.hidden = true;
  document.body.classList.remove("rh-tour-open");
  // Fechar ou pular também dispensa a abertura automática; o tour continua disponível no menu Mais.\n  markCompleted();
}
function install(app) {
  if (app.dataset.guidedTourInstalled === "1") return;
  app.dataset.guidedTourInstalled = "1";
  const sheet = app.querySelector("#employeeMoreSheet");
  if (sheet) {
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
