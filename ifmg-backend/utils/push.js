// Sends real phone notifications (they appear in the phone's notification bar,
// even when the app is closed). Safe to use even if it is not set up yet:
// it simply does nothing until the "web-push" package and the keys exist.
const PushSubscription = require("../models/PushSubscription");

let webpush = null;
let ready   = false;

try {
  webpush = require("web-push");
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || "mailto:indiafirstmoversgroup@gmail.com",
      process.env.VAPID_PUBLIC_KEY,
      process.env.VAPID_PRIVATE_KEY
    );
    ready = true;
  } else {
    console.log("ℹ️  Push alerts are OFF (VAPID keys missing in .env).");
  }
} catch (e) {
  console.log("ℹ️  Push alerts are OFF (run: npm install web-push).");
}

const isReady = () => ready;

async function sendToSubscriptions(subs, payload) {
  const body = JSON.stringify(payload);
  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } },
          body,
          { TTL: 60 * 60 * 24 }   // keep for 1 day if the phone is off
        );
      } catch (err) {
        // Phone uninstalled / permission removed -> forget it
        if (err.statusCode === 404 || err.statusCode === 410) {
          await PushSubscription.deleteOne({ _id: sub._id }).catch(() => {});
        }
      }
    })
  );
}

// Alert one member
async function pushToMember(memberId, payload) {
  if (!ready) return;
  try {
    const subs = await PushSubscription.find({ member: memberId });
    await sendToSubscriptions(subs, payload);
  } catch (e) { console.error("Push failed:", e.message); }
}

// Alert many members (announcements)
async function pushToMembers(memberIds, payload) {
  if (!ready) return;
  try {
    const subs = await PushSubscription.find({ member: { $in: memberIds } });
    await sendToSubscriptions(subs, payload);
  } catch (e) { console.error("Push failed:", e.message); }
}

module.exports = { pushToMember, pushToMembers, isReady };