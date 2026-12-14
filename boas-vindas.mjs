// Boas-vindas para quem chega no Città (texto aprovado em docs/ONBOARDING-BOAS-VINDAS.md, PR 103).
// Só texto. Não bloqueia nada: o Ponto continua livre desde o primeiro acesso e o botão
// "Marcar ponto" só abre a aba Ponto que já existe. Não grava nada no Firestore.
export const WELCOME = {
  title: "Bem-vindo ao Città!",
  opening: "Que bom ter você aqui. Nosso bar é leve, descomplicado e feito pra todo mundo se sentir bem.",
  sections: [
    { title: "Boas-vindas", text: "Aqui você vai encontrar um ambiente acolhedor, atendimento simples e a nossa proposta de vinho descomplicado." },
  ],
  steps: ["Conheça a equipe.", "Veja nosso cardápio simples.", "Saiba como funciona o atendimento.", "Marque seu ponto."],
  action: "Marcar ponto",
};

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
      <p class="emp-welcome-open">${esc(w.opening)}</p>
      ${w.sections.map((s) => `<h3>${esc(s.title)}</h3><p>${esc(s.text)}</p>`).join("")}
      <h3>Primeiros passos</h3>
      <ol class="emp-welcome-steps">${w.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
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
