const express = require("express");
const Notification = require("../models/Notification");
const { protectMember } = require("../middleware/auth");

const router = express.Router();

// ─── GET /api/notifications/summary ───────────────────────────────────────────
// Light call used by the app every ~30 seconds: unread count + newest one
router.get("/summary", protectMember, async (req, res) => {
  try {
    const [count, latest] = await Promise.all([
      Notification.countDocuments({ member: req.member._id, read: false }),
      Notification.findOne({ member: req.member._id }).sort({ createdAt: -1 }),
    ]);

    res.json({
      success: true,
      count,
      latest: latest
        ? {
            id:        latest._id,
            type:      latest.type,
            message:   latest.message,
            read:      latest.read,
            createdAt: latest.createdAt,
          }
        : null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to load alerts." });
  }
});

// ─── GET /api/notifications ───────────────────────────────────────────────────
router.get("/", protectMember, async (req, res) => {
  try {
    const [notifications, unread] = await Promise.all([
      Notification.find({ member: req.member._id }).sort({ createdAt: -1 }).limit(50),
      Notification.countDocuments({ member: req.member._id, read: false }),
    ]);
    res.json({ success: true, unread, notifications });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to load alerts." });
  }
});

// ─── PATCH /api/notifications/read-all ────────────────────────────────────────
router.patch("/read-all", protectMember, async (req, res) => {
  try {
    await Notification.updateMany({ member: req.member._id, read: false }, { read: true });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to update alerts." });
  }
});

// ─── PATCH /api/notifications/:id/read ────────────────────────────────────────
router.patch("/:id/read", protectMember, async (req, res) => {
  try {
    await Notification.findOneAndUpdate(
      { _id: req.params.id, member: req.member._id },
      { read: true }
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: "Failed to update alert." });
  }
});

module.exports = router;