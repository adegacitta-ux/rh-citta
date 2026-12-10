// Firebase client initialization for RH Città.
// These web app settings and the App Check site key are public identifiers;
// protect data with Firebase Security Rules and enforce App Check only after monitoring.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { initializeAppCheck, ReCaptchaEnterpriseProvider, getToken } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app-check.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBhb7aZ0czjamI3R1xX7BcHPMUCZMxJY80",
  authDomain: "rh-citta.firebaseapp.com",
  projectId: "rh-citta",
  storageBucket: "rh-citta.firebasestorage.app",
  messagingSenderId: "530429354017",
  appId: "1:530429354017:web:53ea04c22854db4e64c360"
};

export const firebaseApp = initializeApp(firebaseConfig);

// App Check DESLIGADO (10/12/2026): a chave do reCAPTCHA respondeu 400 (appCheck/recaptcha-error)
// e a tela ficou em "Carregando...". Para religar, corrija a chave no console e troque para true.
const APP_CHECK_ENABLED = false;
const APP_CHECK_SITE_KEY = "6LdRbkQuAAAAAFqN7m2lqjBIQ6aGIZZSJl6OBMtv";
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
