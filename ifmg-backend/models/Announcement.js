const mongoose = require("mongoose");

// A record of every announcement the admin sent (for the admin's history list).
// The members themselves receive it as a Notification.
const announcementSchema = new mongoose.Schema(
  {
    title:     { type: String, trim: true, maxlength: 60 },
    message:   { type: String, required: true, trim: true, maxlength: 300 },
    sentCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Announcement", announcementSchema);