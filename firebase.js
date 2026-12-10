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

// App Check uses the public reCAPTCHA Enterprise site key registered for RH Città Web.
// Keep enforcement disabled in Firebase Console until traffic is verified in monitoring.
export const appCheck = initializeAppCheck(firebaseApp, {
  provider: new ReCaptchaEnterpriseProvider("6LdRbkQuAAAAAFqN7m2lqjBIQ6aGIZZSJl6OBMtv"),
  isTokenAutoRefreshEnabled: true
});

// Diagnóstico (só no console do navegador, F12): mostra se o App Check conseguiu um token.
// Se falhar, a mensagem traz o motivo (ex.: chave de API sem a "Firebase App Check API" liberada,
// domínio não autorizado na chave do reCAPTCHA ou API do reCAPTCHA Enterprise desativada).
getToken(appCheck, false)
  .then(() => console.info("RH Città - App Check OK: token emitido."))
  .catch(error => console.warn("RH Città - App Check FALHOU:", error?.code || "", error?.message || error));

export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
