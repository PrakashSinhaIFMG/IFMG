const mongoose = require("mongoose");
const bcrypt   = require("bcryptjs");

const documentSchema = new mongoose.Schema(
  {
    type: {
      type:     String,
      required: true,
      enum: [
        "Profile Photo",
        "Aadhar Card Front",
        "Aadhar Card Back",
        "PAN Card",
        "GST Certificate",
        "MSME Certificate",
        "Electricity Bill",
        "Office Photo",
        // Legacy values — kept so existing DB docs don't break
        "Aadhar Card",
        "Driving Licence",
        "Police Clearance",
        "Other",
      ],
    },
    icon: {
      type:    String,
      enum:    ["id", "card", "shield", "car", "fileText", "users"],
      default: "fileText",
    },
    status: {
      type:    String,
      enum:    ["pending", "verified", "rejected"],
      default: "verified",
    },
    cloudinaryPublicId: String,
    fileUrl:            String,
    fileName:           String,
    fileSize:           Number,
    mimeType:           String,
    uploadedAt:         { type: Date, default: Date.now },
    verifiedAt:         Date,
    notes:              String,
  },
  { _id: true }
);

const memberSchema = new mongoose.Schema(
  {
    name: {
      type:     String,
      required: [true, "Name is required"],
      trim:     true,
    },
    initials: String,
    phone: {
      type:     String,
      required: [true, "Phone is required"],
      trim:     true,
    },
    email: {
      type:      String,
      trim:      true,
      lowercase: true,
    },
    // Member login password (hashed). Never returned in queries by default.
    password: {
      type:      String,
      minlength: [6, "Password must be at least 6 characters"],
      select:    false,
    },
    city: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      "City",
      required: [true, "City is required"],
    },
    profilePicUrl:      String,
    profilePicPublicId: String,
    joined: {
      type:    String,
      default: () => {
        const d = new Date();
        return d.toLocaleString("en-US", { month: "short", year: "numeric" });
      },
    },
    isActive: { type: Boolean, default: true },
    docs:     [documentSchema],
  },
  { timestamps: true }
);

// Make initials from name
memberSchema.pre("save", function (next) {
  if (this.isModified("name")) {
    this.initials = this.name
      .split(" ")
      .map(w => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  }
  next();
});

// Hash password before saving (only when it was changed)
memberSchema.pre("save", async function (next) {
  if (!this.isModified("password") || !this.password) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Compare password at login
memberSchema.methods.comparePassword = async function (candidate) {
  if (!this.password) return false;
  return bcrypt.compare(candidate, this.password);
};

module.exports = mongoose.model("Member", memberSchema);