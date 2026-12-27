const mongoose = require("mongoose");

const jobSchema = new mongoose.Schema(
  {
    title: {
      type:     String,
      required: [true, "Title is required"],
      trim:     true,
    },
    description: {
      type:    String,
      trim:    true,
      default: "",
    },
    // Member who gives the work
    givenBy: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      "Member",
      required: true,
    },
    // Member who does the work
    assignedTo: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      "Member",
      required: true,
    },
    amount: {
      type:     Number,
      required: [true, "Amount is required"],
      min:      [0, "Amount cannot be negative"],
    },
    status: {
      type:    String,
      enum:    ["assigned", "accepted", "completed", "cancelled"],
      default: "assigned",
    },
    paymentStatus: {
      type:    String,
      enum:    ["unpaid", "paid"],
      default: "unpaid",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Job", jobSchema);