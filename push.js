// Avisos de XP no celular: liga/desliga o push deste aparelho para o colaborador logado.
// Guarda só o token do aparelho em push_tokens/{colaborador} (regras: só a própria pessoa).
// Quem manda o aviso é a Cloud Function xpNoCelular (functions/index.js).
import { firebaseApp as app, db } from "./firebase.js";
import { doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { pushSupport, addToken, removeToken } from "./push.mjs?v=20261222-convite1";

// Chave pública de push da Web (Firebase Console › Configurações do projeto › Cloud Messaging ›
// Certificados push da Web). É pública por natureza. Vazia = cartão de avisos escondido.
export const VAPID_KEY = "BIq9aagKw4pLhHI5_UKvvJIHv6wyzY-T2FTENjWkexbSyzYtpWmu26i8C7FdQl-tAYE0BT7_uQqhCoI0f39vheQ";
const PUSH = "push_tokens";
const localKey = (emp) => "rhCittaPush:" + emp;

export function env() {
  const ua = navigator.userAgent || "";
  const isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let standalone = window.navigator.standalone === true;
  try { standalone = standalone || window.matchMedia("(display-mode: standalone)").matches; } catch (e) {}
  return {
    hasSW: "serviceWorker" in navigator, hasPush: "PushManager" in window, hasNotification: "Notification" in window,
    permission: "Notification" in window ? Notification.permission : "default", isIOS, standalone,
  };
}

// Estado para a tela: "escondido" | "ios-instalar" | "sem-suporte" | "bloqueado" | "ligado" | "desligado".
export function pushState(employeeId) {
  if (!VAPID_KEY) return "escondido";
  const s = pushSupport(env());
  if (s !== "ok") return s;
  let saved = null;
  try { saved = localStorage.getItem(localKey(employeeId)); } catch (e) {}
  return saved && Notification.permission === "granted" ? "ligado" : "desligado";
}

async function messaging() {
  const m = await import("https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging.js");
  if (!(await m.isSupported())) throw new Error("Este navegador não recebe avisos.");
  return { m, messaging: m.getMessaging(app) };
}

// Precisa ser chamado a partir de um toque (o iPhone só pede permissão assim).
export async function enablePush(employeeId) {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error(perm === "denied" ? "Avisos bloqueados. Libere nas configurações do celular." : "Permissão não concedida.");
  const reg = await navigator.serviceWorker.ready;
  const { m, messaging: msg } = await messaging();
  const token = await m.getToken(msg, { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
  if (!token) throw new Error("Não foi possível ativar os avisos neste aparelho.");
  const ref = doc(db, PUSH, employeeId);
  const snap = await getDoc(ref);
  const tokens = addToken(snap.exists() ? snap.data().tokens : [], token);
  await setDoc(ref, { employeeId, tokens, updatedAt: serverTimestamp() });
  try { localStorage.setItem(localKey(employeeId), token); } catch (e) {}
  return token;
}

export async function disablePush(employeeId) {
  let token = null;
  try { token = localStorage.getItem(localKey(employeeId)); } catch (e) {}
  let fail = null;
  if (token) {
    try {
      const ref = doc(db, PUSH, employeeId);
      const snap = await getDoc(ref);
      if (snap.exists()) await setDoc(ref, { employeeId, tokens: removeToken(snap.data().tokens, token), updatedAt: serverTimestamp() });
    } catch (e) { fail = e; }
    // Apagar o token no aparelho invalida o envio mesmo se o Firestore falhou.
    let deleted = false;
    try { const { m, messaging: msg } = await messaging(); deleted = await m.deleteToken(msg); } catch (e) {}
    if (fail && !deleted) throw fail;
  }
  try { localStorage.removeItem(localKey(employeeId)); } catch (e) {}
}
