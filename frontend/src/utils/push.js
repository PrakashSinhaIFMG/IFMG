import { pushAPI, getMemberToken } from "../services/api";

// Can this phone/browser show notifications in the notification bar?
export const pushSupported = () =>
  typeof window !== "undefined" &&
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

function urlBase64ToUint8Array(base64) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

// Subscribe this phone and tell the server (member must be logged in)
async function subscribeAndSave() {
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const { key } = await pushAPI.publicKey();
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(key),
    });
  }
  await pushAPI.subscribe(sub.toJSON());
  return true;
}

// Called by the "Turn on" button. Returns "granted", "denied", "default" or "unsupported".
export async function enablePush() {
  if (!pushSupported()) return "unsupported";
  const result = await Notification.requestPermission();
  if (result === "granted") {
    try { await subscribeAndSave(); } catch (e) { /* server not set up yet */ }
  }
  return result;
}

// Called when a member logs in / the app opens: keep this phone registered
export async function syncPush() {
  try {
    if (!pushSupported() || Notification.permission !== "granted") return;
    await subscribeAndSave();
  } catch (e) { /* ignore */ }
}

// Called on logout so the next person on this phone does not get this member's alerts
export async function unsubscribePush() {
  const token = getMemberToken();          // read it NOW, before it is cleared
  try {
    if (!pushSupported() || !token) return;
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;
    await pushAPI.unsubscribe(sub.endpoint, token);
    await sub.unsubscribe();
  } catch (e) { /* ignore */ }
}