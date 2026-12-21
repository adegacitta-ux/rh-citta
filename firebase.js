// Firebase client initialization for RH Città.
// These web app settings and the App Check site key are public identifiers;
// protect data with Firebase Security Rules and enforce App Check only after monitoring.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { initializeAppCheck, ReCaptchaEnterpriseProvider, getToken } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app-check.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { authSettings } from "./auth-domain.mjs";

// iPhone/iPad com o app aberto pelo ícone da tela inicial: a janela (popup) do login do Google fica
// preta e não volta. Ali o login é por redirecionamento, com a página de retorno no próprio domínio
// do app. No GitHub Pages ela vem do repositório adegacitta-ux.github.io (pasta __/auth, cópia dos
// arquivos do Firebase); no domínio próprio (rh.cittaboteco.com.br, Firebase Hosting) o próprio
// Hosting a serve. Mesmo domínio = o iPhone não bloqueia o retorno do login. Regra em auth-domain.mjs.
function isIOSInstalledApp() {
  if (typeof navigator === "undefined" || typeof window === "undefined") return false;
  const ua = navigator.userAgent || "";
  const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let standalone = window.navigator.standalone === true;
  try { standalone = standalone || window.matchMedia("(display-mode: standalone)").matches; } catch (e) {}
  return ios && standalone;
}
const AUTH = authSettings(typeof location !== "undefined" ? location.hostname : "", isIOSInstalledApp());
export const iosAppRedirectLogin = AUTH.iosAppRedirectLogin;

const firebaseConfig = {
  apiKey: "AIzaSyBhb7aZ0czjamI3R1xX7BcHPMUCZMxJY80",
  authDomain: AUTH.authDomain,
  projectId: "rh-citta",
  storageBucket: "rh-citta.firebasestorage.app",
  messagingSenderId: "530429354017",
  appId: "1:530429354017:web:53ea04c22854db4e64c360"
};

export const firebaseApp = initializeApp(firebaseConfig);

// App Check religado (21/12/2026) em modo MONITORAMENTO (o Firestore não exige o token no console).
// O 400 de 10/12 (appCheck/recaptcha-error) vinha da chave copiada errada: "I" maiúsculo e "l"
// minúsculo trocados. A chave certa é a "RH Città Web" do console (Fraud Defense > Chaves), que
// precisa listar os domínios rh.cittaboteco.com.br, rh-citta.web.app, rh-citta.firebaseapp.com e
// adegacitta-ux.github.io. Para desligar de novo: troque para false.
const APP_CHECK_ENABLED = true;
const APP_CHECK_SITE_KEY = "6LdRbkQuAAAAAFqN7m2IqjBIQ6aGlZZSJl6OBMtv";
export const appCheck = APP_CHECK_ENABLED ? initializeAppCheck(firebaseApp, {
  provider: new ReCaptchaEnterpriseProvider(APP_CHECK_SITE_KEY),
  isTokenAutoRefreshEnabled: true
}) : null;

// Diagnóstico (console do navegador, F12): mostra se o App Check conseguiu um token.
if (appCheck) {
  getToken(appCheck, false)
    .then(() => console.info("RH Città - App Check OK: token emitido."))
    .catch(error => console.warn("RH Città - App Check FALHOU:", error?.code || "", error?.message || error));
}

export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
