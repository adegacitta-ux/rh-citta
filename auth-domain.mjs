// Escolhe o authDomain do login Google conforme o endereço em que o RH está aberto.
// Regra pura (sem Firebase) para testar com `node --test auth-domain.test.mjs`.
//
// - Domínio próprio (Firebase Hosting do projeto rh-citta): o próprio Hosting serve /__/auth,
//   então o login usa o mesmo domínio em todos os aparelhos. Exige, antes do uso real:
//   domínio em Authentication > Domínios autorizados e
//   https://rh.cittaboteco.com.br/__/auth/handler nas URIs de redirecionamento do cliente OAuth.
// - GitHub Pages (adegacitta-ux.github.io): só o iPhone com o app instalado usa o mesmo domínio,
//   graças à cópia de /__/auth no repositório adegacitta-ux.github.io. Os demais usam firebaseapp.com.
// - Qualquer outro endereço (rh-citta.web.app, localhost): firebaseapp.com, como sempre.
export const CUSTOM_DOMAIN = "rh.cittaboteco.com.br";
export const GITHUB_PAGES_HOST = "adegacitta-ux.github.io";
export const DEFAULT_AUTH_DOMAIN = "rh-citta.firebaseapp.com";

export function authSettings(hostname, iosInstalledApp) {
  const host = String(hostname || "").toLowerCase();
  if (host === CUSTOM_DOMAIN) {
    return { authDomain: CUSTOM_DOMAIN, iosAppRedirectLogin: Boolean(iosInstalledApp) };
  }
  if (host === GITHUB_PAGES_HOST && iosInstalledApp) {
    return { authDomain: GITHUB_PAGES_HOST, iosAppRedirectLogin: true };
  }
  return { authDomain: DEFAULT_AUTH_DOMAIN, iosAppRedirectLogin: false };
}
