const mongoose = require("mongoose");

// One row = one phone/browser that agreed to get alerts for a member
const pushSubscriptionSchema = new mongoose.Schema(
  {
    member:   { type: mongoose.Schema.Types.ObjectId, ref: "Member", required: true, index: true },
    endpoint: { type: String, required: true, unique: true },
    keys: {
      p256dh: { type: String, required: true },
      auth:   { type: String, required: true },
    },
    userAgent: String,
  },
  { timestamps: true }
);

module.exports = mongoose.model("PushSubscription", pushSubscriptionSchema);