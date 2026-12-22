// Notificações de novas reservas para o aparelho do administrador logado.
import { firebaseApp as app, db } from "./firebase.js";
import { doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { env } from "./push.js?v=20261222-convite1";
import { pushSupport, reservationInvite } from "./push.mjs?v=20261222-convite1";

const VAPID_KEY = "BIq9aagKw4pLhHI5_UKvvJIHv6wyzY-T2FTENjWkexbSyzYtpWmu26i8C7FdQl-tAYE0BT7_uQqhCoI0f39vheQ";
const localKey = uid => "rhCittaAdminPush:" + uid;
const inviteKey = uid => "rhCittaAdminPushInvite:" + uid;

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

// Convite na tela Hoje. Some quando os avisos estão ligados ou quando a pessoa toca em "Agora não"
// (só neste aparelho; o botão continua em Reservas).
export function mountAdminPushInvite(box, uid) {
  if (!box || !uid) return;
  let dismissed = false;
  try { dismissed = !!localStorage.getItem(inviteKey(uid)); } catch (error) {}
  const support = pushSupport(env());
  const invite = reservationInvite(support !== "ok" ? support : adminPushEnabled(uid) ? "ligado" : "desligado", dismissed);
  if (!invite) { box.innerHTML = ""; return; }
  box.innerHTML = '<section class="panel dash-push-invite" aria-label="Avisos de novas reservas"><span aria-hidden="true">📲</span><div><b>' + invite.title + '</b><small role="status">' + invite.detail + '</small>' +
    '<div class="dash-push-actions">' + (invite.canEnable ? '<button type="button" class="btn btn-dark" data-push-enable>Ativar avisos</button>' : '') +
    '<button type="button" class="btn btn-outline" data-push-later>Agora não</button></div></div></section>';
  const message = box.querySelector("small");
  const enable = box.querySelector("[data-push-enable]");
  const later = box.querySelector("[data-push-later]");
  later.addEventListener("click", () => {
    try { localStorage.setItem(inviteKey(uid), "1"); } catch (error) {}
    box.innerHTML = "";
  });
  enable?.addEventListener("click", async () => {
    enable.disabled = true;
    enable.textContent = "Ativando...";
    try {
      await enableAdminPush(uid);
      message.textContent = "Pronto! As novas reservas do site vão chegar neste aparelho, mesmo com o RH fechado.";
      enable.remove(); later.remove();
    } catch (error) {
      message.textContent = error.message || "Não foi possível ativar os avisos. Tente de novo.";
      enable.disabled = false;
      enable.textContent = "Ativar avisos";
    }
  });
}
