// Avisos de XP no celular (push) — partes puras, testadas em push.test.mjs.
// O app guarda o "endereço" do aparelho (token do Firebase Cloud Messaging) em push_tokens/{colaborador};
// a função xpNoCelular (functions/) manda o aviso quando nasce um evento de XP.

export const PUSH_MAX_TOKENS = 5;

// Em que situação o aparelho está: "ok" (pode ativar), "ios-instalar" (iPhone fora do app da tela
// inicial), "sem-suporte" (navegador antigo) ou "bloqueado" (pessoa negou nas configurações).
export function pushSupport({ hasSW, hasPush, hasNotification, permission, isIOS, standalone }) {
  if (isIOS && !standalone) return "ios-instalar";
  if (!hasSW || !hasPush || !hasNotification) return "sem-suporte";
  if (permission === "denied") return "bloqueado";
  return "ok";
}

// Lista de tokens depois de ligar (o mais novo no fim, sem repetir, no máximo PUSH_MAX_TOKENS).
export function addToken(tokens = [], token) {
  const list = (Array.isArray(tokens) ? tokens : []).filter((t) => typeof t === "string" && t && t !== token);
  if (typeof token === "string" && token) list.push(token);
  return list.slice(-PUSH_MAX_TOKENS);
}
export function removeToken(tokens = [], token) {
  return (Array.isArray(tokens) ? tokens : []).filter((t) => t !== token);
}

// Convite da tela Hoje (gestão) para receber as novas reservas do site neste aparelho.
// state = "ligado" | "desligado" | "ios-instalar" | "bloqueado" | "sem-suporte". null = não mostra nada.
export function reservationInvite(state, dismissed) {
  if (dismissed) return null;
  const title = "Receba as novas reservas neste aparelho";
  if (state === "desligado") return { title, detail: "O aviso chega na hora, mesmo com o RH fechado.", canEnable: true };
  if (state === "ios-instalar") return { title, detail: "No iPhone, os avisos só funcionam pelo app na Tela de Início: no Safari, toque em Compartilhar › Adicionar à Tela de Início e abra o RH por lá.", canEnable: false };
  if (state === "bloqueado") return { title, detail: "As notificações estão bloqueadas neste aparelho. Libere nas configurações do navegador e abra o RH de novo.", canEnable: false };
  return null;
}
