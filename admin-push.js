// Notificações de novas reservas para o aparelho do administrador logado.
import { firebaseApp as app, db } from "./firebase.js";
import { doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const VAPID_KEY = "BIq9aagKw4pLhHI5_UKvvJIHv6wyzY-T2FTENjWkexbSyzYtpWmu26i8C7FdQl-tAYE0BT7_uQqhCoI0f39vheQ";
const localKey = uid => "rhCittaAdminPush:" + uid;

export function adminPushEnabled(uid) {
  try { return !!localStorage.getItem(localKey(uid)) && typeof Notification !== "undefined" && Notification.permission === "granted"; }
  catch (error) { return false; }
}
async function getMessagingClient() {
  const m = await import("https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging.js");
  if (!(await m.isSupported())) throw new Error("Este navegador não oferece suporte a notificações push.");
  return { m, messaging: m.getMessaging(app) };
}
export async function enableAdminPush(uid) {
  if (!uid) throw new Error("Entre novamente no RH para ativar os avisos.");
  if (!("serviceWorker" in navigator) || !("Notification" in window)) throw new Error("Este aparelho não oferece suporte a notificações.");
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error(permission === "denied" ? "Avisos bloqueados. Libere as notificações nas configurações do navegador." : "Permissão não concedida.");
  const registration = await navigator.serviceWorker.ready;
  const { m, messaging } = await getMessagingClient();
  const token = await m.getToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration });
  if (!token) throw new Error("Não foi possível registrar este aparelho para receber avisos.");
  const ref = doc(db, "admin_push_tokens", uid);
  const snap = await getDoc(ref);
  const tokens = [...new Set([...(snap.exists() ? snap.data().tokens || [] : []), token])].slice(-5);
  await setDoc(ref, { uid, tokens, updatedAt: serverTimestamp() });
  try { localStorage.setItem(localKey(uid), token); } catch (error) {}
  return token;
}
export async function disableAdminPush(uid) {
  let token = null;
  try { token = localStorage.getItem(localKey(uid)); } catch (error) {}
  if (token) {
    const ref = doc(db, "admin_push_tokens", uid);
    const snap = await getDoc(ref);
    if (snap.exists()) await setDoc(ref, { uid, tokens: (snap.data().tokens || []).filter(item => item !== token), updatedAt: serverTimestamp() });
    try { const { m, messaging } = await getMessagingClient(); await m.deleteToken(messaging); } catch (error) {}
  }
  try { localStorage.removeItem(localKey(uid)); } catch (error) {}
}
