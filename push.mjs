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
