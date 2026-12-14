// Boas-vindas para quem chega no Città (texto aprovado em docs/ONBOARDING-BOAS-VINDAS.md, PR 103).
// Só texto. Não bloqueia nada: o Ponto continua livre desde o primeiro acesso e o botão
// "Marcar ponto" só abre a aba Ponto que já existe. O RH pode editar o texto (cleanWelcome).
export const WELCOME = {
  title: "Bem-vindo ao Città!",
  opening: "Que bom ter você aqui. Nosso bar é leve, descomplicado e feito pra todo mundo se sentir bem.",
  sections: [
    { title: "Boas-vindas", text: "Aqui você vai encontrar um ambiente acolhedor, atendimento simples e a nossa proposta de vinho descomplicado." },
  ],
  steps: ["Conheça a equipe.", "Veja nosso cardápio simples.", "Saiba como funciona o atendimento.", "Marque seu ponto."],
  action: "Marcar ponto",
};

// Texto editável pelo RH (Academia › Boas-vindas, 14/12): fica em app_settings/boasvindas.
// Sem documento (ou campo vazio), vale o texto aprovado acima.
export const WELCOME_LIMITS = { title: 80, opening: 600, sectionTitle: 80, sectionText: 1500, sections: 8, step: 120, steps: 10, action: 40 };
const cut = (v, n) => String(v ?? "").replace(/\r/g, "").trim().slice(0, n);
export function cleanWelcome(input) {
  const L = WELCOME_LIMITS;
  const w = input && typeof input === "object" ? input : {};
  const sections = (Array.isArray(w.sections) ? w.sections : [])
    .map((x) => ({ title: cut(x?.title, L.sectionTitle), text: cut(x?.text, L.sectionText) }))
    .filter((x) => x.title || x.text).slice(0, L.sections);
  const steps = (Array.isArray(w.steps) ? w.steps : []).map((x) => cut(x, L.step)).filter(Boolean).slice(0, L.steps);
  return {
    title: cut(w.title, L.title) || WELCOME.title,
    opening: typeof w.opening === "string" ? cut(w.opening, L.opening) : WELCOME.opening,
    sections: Array.isArray(w.sections) ? sections : WELCOME.sections,
    steps: Array.isArray(w.steps) ? steps : WELCOME.steps,
    action: cut(w.action, L.action) || WELCOME.action,
  };
}
// O que o RH grava (sem defaults misturados): os mesmos campos limpos.
export function welcomeForSave(input) {
  const c = cleanWelcome(input);
  return { title: c.title, opening: c.opening, sections: c.sections, steps: c.steps, action: c.action };
}

// Aviso no Ponto para quem ainda não concluiu as boas-vindas, até concluir ou fechar no ✕.
// As boas-vindas liberam a Academia (Ronan, 14/12); o Ponto nunca depende delas.
export const WELCOME_DISMISS_KEY = "rhCittaWelcomeDismissed";
export function showWelcomeBanner({ done, dismissed }) {
  return !done && !dismissed;
}

const esc = (v = "") => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function welcomeHtml(w = WELCOME) {
  return `<h2 class="emp-title">${esc(w.title)}</h2>
    <div class="emp-card emp-welcome">
      ${w.opening ? `<p class="emp-welcome-open">${esc(w.opening)}</p>` : ""}
      ${w.sections.map((s) => `${s.title ? `<h3>${esc(s.title)}</h3>` : ""}${s.text ? s.text.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("") : ""}`).join("")}
      ${w.steps.length ? `<h3>Primeiros passos</h3>
      <ol class="emp-welcome-steps">${w.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>` : ""}
      <button type="button" class="btn btn-dark emp-btn" data-welcome-ponto>${esc(w.action)}</button>
    </div>
    <div class="emp-card emp-welcome-done" id="employeeWelcomeDone"><p class="muted">Carregando…</p></div>`;
}

export function welcomeDoneHtml(state) {
  if (state === "done") return `<p class="emp-welcome-ok">✓ Boas-vindas concluídas. A Academia Città está liberada.</p><button type="button" class="btn btn-light emp-btn" data-welcome-academia>Abrir a Academia</button>`;
  if (state === "error") return `<p class="form-error">Não deu para salvar agora. Confira a internet e tente de novo.</p><button type="button" class="btn btn-dark emp-btn" data-welcome-finish>Concluir boas-vindas</button>`;
  return `<p>Leu tudo? Toque em concluir para liberar os cursos da Academia Città.</p><button type="button" class="btn btn-dark emp-btn" data-welcome-finish${state === "saving" ? " disabled" : ""}>${state === "saving" ? "Salvando…" : "Concluir boas-vindas"}</button>`;
}

export function welcomeBannerHtml() {
  return `<div class="emp-welcome-banner"><button type="button" class="emp-welcome-open-btn" data-welcome-open>👋 <span><b>Novo por aqui?</b><small>Leia as boas-vindas e libere a Academia</small></span><i>›</i></button><button type="button" class="emp-welcome-close" data-welcome-close aria-label="Fechar aviso">✕</button></div>`;
}
