const express          = require("express");
const PushSubscription = require("../models/PushSubscription");
const { protectMember } = require("../middleware/auth");

const router = express.Router();

// ─── GET /api/push/public-key ─────────────────────────────────────────────────
// The browser needs this public key to subscribe. (It is safe to share.)
router.get("/public-key", (req, res) => {
  const key = process.env.VAPID_PUBLIC_KEY;
  if (!key) return res.status(503).json({ success: false, message: "Phone alerts are not set up yet." });
  res.json({ success: true, key });
});

// ─── POST /api/push/subscribe ─────────────────────────────────────────────────
// Logged-in member saves THIS phone for alerts. The member id comes from the token.
router.post("/subscribe", protectMember, async (req, res) => {
  try {
    const sub = req.body && req.body.subscription;
    const endpoint = sub && sub.endpoint;
    const p256dh   = sub && sub.keys && sub.keys.p256dh;
    const auth     = sub && sub.keys && sub.keys.auth;

    if (typeof endpoint !== "string" || !/^https:\/\//.test(endpoint) || endpoint.length > 1000 ||
        typeof p256dh !== "string" || typeof auth !== "string" || p256dh.length > 300 || auth.length > 100) {
      return res.status(400).json({ success: false, message: "Invalid subscription." });
    }

    // If another member used this same phone before, it now belongs to this member
    await PushSubscription.findOneAndUpdate(
      { endpoint },
      {
        member: req.member._id,
        endpoint,
        keys: { p256dh, auth },
        userAgent: String(req.headers["user-agent"] || "").slice(0, 200),
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.json({ success: true });
  } catch (err) {
    console.error("Subscribe error:", err.message);
    res.status(500).json({ success: false, message: "Could not save phone alerts." });
  }
});

// ─── POST /api/push/unsubscribe ───────────────────────────────────────────────
router.post("/unsubscribe", protectMember, async (req, res) => {
  try {
    const endpoint = req.body && req.body.endpoint;
    if (typeof endpoint !== "string") {
      return res.status(400).json({ success: false, message: "Invalid request." });
    }
    // Only this member's own entry can be removed
    await PushSubscription.deleteOne({ endpoint, member: req.member._id });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: "Could not turn off phone alerts." });
  }
});

module.exports = router;