const express      = require("express");
const Member       = require("../models/Member");
const Notification = require("../models/Notification");
const Announcement = require("../models/Announcement");
const { protect }  = require("../middleware/auth");
const { pushToMembers } = require("../utils/push");

const router = express.Router();

// ─── POST /api/announcements ──────────────────────────────────────────────────
// ADMIN ONLY. Sends one message to every active member's alerts page.
router.post("/", protect, async (req, res) => {
  try {
    const { title, message } = req.body;

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ success: false, message: "Write a message first." });
    }
    if (message.trim().length > 300) {
      return res.status(400).json({ success: false, message: "Message is too long (max 300 characters)." });
    }
    if (title !== undefined && title !== null && title !== "") {
      if (typeof title !== "string" || title.trim().length > 60) {
        return res.status(400).json({ success: false, message: "Title is too long (max 60 characters)." });
      }
    }

    const cleanTitle   = title ? title.trim() : "";
    const cleanMessage = message.trim();
    const text = cleanTitle ? `${cleanTitle}: ${cleanMessage}` : cleanMessage;

    const members = await Member.find({ isActive: true }).select("_id");
    if (members.length === 0) {
      return res.status(400).json({ success: false, message: "There are no members to send to." });
    }

    // One alert per member
    await Notification.insertMany(
      members.map((m) => ({ member: m._id, type: "announcement", message: text })),
      { ordered: false }
    );

    // Phone notification bar (does nothing if push is not set up)
    pushToMembers(
      members.map((m) => m._id),
      { title: cleanTitle ? `📢 ${cleanTitle}` : "📢 IFMG Announcement", body: cleanMessage, tag: "announcement", url: "/" }
    );

    const record = await Announcement.create({
      title: cleanTitle || undefined,
      message: cleanMessage,
      sentCount: members.length,
    });

    res.status(201).json({
      success: true,
      message: `Announcement sent to ${members.length} member${members.length === 1 ? "" : "s"}.`,
      announcement: record,
    });
  } catch (err) {
    console.error("Announcement error:", err.message);
    res.status(500).json({ success: false, message: "Failed to send announcement." });
  }
});

// ─── GET /api/announcements ───────────────────────────────────────────────────
// ADMIN ONLY. History of what was sent.
router.get("/", protect, async (req, res) => {
  try {
    const list = await Announcement.find().sort({ createdAt: -1 }).limit(30);
    res.json({ success: true, announcements: list });
  } catch (err) {
    res.status(500).json({ success: false, message: "Failed to load announcements." });
  }
});

module.exports = router;