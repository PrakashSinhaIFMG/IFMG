const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    // Member who receives this notification
    member: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      "Member",
      required: true,
      index:    true,
    },
    type: {
      type:     String,
      enum:     ["assigned", "accepted", "completed", "cancelled", "paid", "announcement"],
      required: true,
    },
    message: { type: String, required: true },
    job:     { type: mongoose.Schema.Types.ObjectId, ref: "Job" },
    read:    { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Notification", notificationSchema);