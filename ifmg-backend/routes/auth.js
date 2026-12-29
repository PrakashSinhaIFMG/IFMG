const express = require("express");
const jwt     = require("jsonwebtoken");
const bcrypt  = require("bcryptjs");
const { body, validationResult } = require("express-validator");
const Admin   = require("../models/Admin");
const Member  = require("../models/Member");
const { protect, protectMember } = require("../middleware/auth");

const router = express.Router();

// Security settings for member login
const MAX_ATTEMPTS = 5;     // wrong passwords allowed
const LOCK_MINUTES = 15;    // how long the account stays locked
// Used so a wrong phone number takes the same time as a wrong password
const DUMMY_HASH = bcrypt.hashSync("ifmg-not-a-real-password", 12);

// Helper: sign JWT (admin)
const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

// Helper: sign JWT (member) — has role "member" so it can't be used as admin
const signMemberToken = (id) =>
  jwt.sign({ id, role: "member" }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

// ─── POST /api/auth/login ─────────────────────────────────────────────────────
router.post(
  "/login",
  [
    body("email").isEmail().withMessage("Valid email required").normalizeEmail(),
    body("password").isString().notEmpty().isLength({ max: 128 }).withMessage("Password required"),
  ],
  async (req, res) => {
    // Validate
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { email, password } = req.body;

    try {
      // Find admin with password field included
      const admin = await Admin.findOne({ email }).select("+password");
      if (!admin) {
        await bcrypt.compare(password, DUMMY_HASH);
        return res.status(401).json({ success: false, message: "Invalid credentials." });
      }
      if (!(await admin.comparePassword(password))) {
        return res.status(401).json({ success: false, message: "Invalid credentials." });
      }

      // Update last login
      admin.lastLogin = new Date();
      await admin.save({ validateBeforeSave: false });

      const token = signToken(admin._id);

      res.json({
        success: true,
        token,
        admin: {
          id:        admin._id,
          email:     admin.email,
          name:      admin.name,
          lastLogin: admin.lastLogin,
        },
      });
    } catch (err) {
      console.error("Login error:", err);
      res.status(500).json({ success: false, message: "Server error during login." });
    }
  }
);

// ─── GET /api/auth/me ─────────────────────────────────────────────────────────
router.get("/me", protect, (req, res) => {
  res.json({
    success: true,
    admin: {
      id:        req.admin._id,
      email:     req.admin.email,
      name:      req.admin.name,
      lastLogin: req.admin.lastLogin,
    },
  });
});

// ─── POST /api/auth/change-password ──────────────────────────────────────────
router.post(
  "/change-password",
  protect,
  [
    body("currentPassword").notEmpty().withMessage("Current password required"),
    body("newPassword").isString().isLength({ min: 8, max: 128 }).withMessage("New password must be at least 8 characters"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { currentPassword, newPassword } = req.body;

    try {
      const admin = await Admin.findById(req.admin._id).select("+password");
      if (!(await admin.comparePassword(currentPassword))) {
        return res.status(401).json({ success: false, message: "Current password is incorrect." });
      }

      admin.password = newPassword;
      await admin.save();

      res.json({ success: true, message: "Password changed successfully." });
    } catch (err) {
      res.status(500).json({ success: false, message: "Server error." });
    }
  }
);

// ─── POST /api/auth/member-login ──────────────────────────────────────────────
// Members log in with PHONE NUMBER + password
router.post(
  "/member-login",
  [
    body("phone").isString().notEmpty().withMessage("Phone number required"),
    body("password").isString().notEmpty().isLength({ max: 128 }).withMessage("Password required"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: "Enter your phone number and password." });
    }

    const { phone, password } = req.body;
    const BAD = { success: false, message: "Invalid phone number or password." };

    // Keep digits only, then use the last 10 digits
    // (so "98765 43210", "+91 98765-43210" and "9876543210" all work)
    const digits = String(phone).replace(/\D/g, "").slice(-10);
    if (digits.length < 10) {
      return res.status(400).json({ success: false, message: "Enter a valid 10 digit phone number." });
    }

    try {
      // Match the phone even if it was saved with spaces, dashes or +91
      // (digits only go into this pattern, so it is safe)
      const phoneRegex = new RegExp(digits.split("").join("\\D*") + "\\D*$");

      const member = await Member
        .findOne({ phone: phoneRegex, isActive: true })
        .select("+password +loginAttempts +lockUntil");

      // Unknown phone: still do the slow password check so timing gives nothing away
      if (!member) {
        await bcrypt.compare(password, DUMMY_HASH);
        return res.status(401).json(BAD);
      }

      // Account is locked after too many wrong passwords
      if (member.lockUntil && member.lockUntil.getTime() > Date.now()) {
        const mins = Math.ceil((member.lockUntil.getTime() - Date.now()) / 60000);
        return res.status(429).json({
          success: false,
          message: `Too many wrong attempts. Try again in ${mins} minute${mins === 1 ? "" : "s"}.`,
        });
      }

      const ok = member.password && (await member.comparePassword(password));

      if (!ok) {
        const lockExpired = member.lockUntil && member.lockUntil.getTime() <= Date.now();
        const attempts = (lockExpired ? 0 : member.loginAttempts || 0) + 1;
        const update = { loginAttempts: attempts };
        if (attempts >= MAX_ATTEMPTS) {
          update.loginAttempts = 0;
          update.lockUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
        }
        await Member.updateOne({ _id: member._id }, update);
        return res.status(401).json(BAD);
      }

      // Correct password: clear old failed attempts
      if (member.loginAttempts || member.lockUntil) {
        await Member.updateOne(
          { _id: member._id },
          { loginAttempts: 0, $unset: { lockUntil: 1 } }
        );
      }

      const token = signMemberToken(member._id);

      res.json({
        success: true,
        token,
        member: {
          id:    member._id,
          name:  member.name,
          phone: member.phone,
        },
      });
    } catch (err) {
      console.error("Member login error:", err.message);
      res.status(500).json({ success: false, message: "Server error during login." });
    }
  }
);

// ─── POST /api/auth/member-change-password ───────────────────────────────────
// A logged-in member changes THEIR OWN password (identity comes from the token).
// Old logins on other phones stop working, so a fresh token is returned.
router.post(
  "/member-change-password",
  protectMember,
  [
    body("currentPassword").isString().notEmpty().isLength({ max: 128 }),
    body("newPassword").isString().isLength({ min: 8, max: 128 })
      .withMessage("New password must be at least 8 characters."),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const first = errors.array()[0];
      return res.status(400).json({
        success: false,
        message: first.msg && first.msg !== "Invalid value"
          ? first.msg
          : "Enter your current password and a new one.",
      });
    }

    const { currentPassword, newPassword } = req.body;

    try {
      const member = await Member
        .findById(req.member._id)
        .select("+password +loginAttempts +lockUntil");

      if (member.lockUntil && member.lockUntil.getTime() > Date.now()) {
        return res.status(429).json({ success: false, message: "Too many wrong attempts. Try again later." });
      }

      if (!member.password || !(await member.comparePassword(currentPassword))) {
        const attempts = (member.loginAttempts || 0) + 1;
        const update = { loginAttempts: attempts };
        if (attempts >= MAX_ATTEMPTS) {
          update.loginAttempts = 0;
          update.lockUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
        }
        await Member.updateOne({ _id: member._id }, update);
        return res.status(401).json({ success: false, message: "Current password is incorrect." });
      }

      if (currentPassword === newPassword) {
        return res.status(400).json({ success: false, message: "New password must be different from the current one." });
      }

      member.password = newPassword;     // hashed by the pre-save hook
      member.loginAttempts = 0;
      member.lockUntil = undefined;
      await member.save();

      res.json({
        success: true,
        message: "Password changed.",
        token: signMemberToken(member._id), // fresh login for THIS phone
      });
    } catch (err) {
      console.error("Change password error:", err.message);
      res.status(500).json({ success: false, message: "Could not change password." });
    }
  }
);

// ─── PATCH /api/auth/member-address ───────────────────────────────────────────
// A logged-in member sets THEIR OWN office address. (id comes from the login)
router.patch("/member-address", protectMember, async (req, res) => {
  try {
    const address = req.body && req.body.officeAddress;
    if (typeof address !== "string" || address.trim().length > 300) {
      return res.status(400).json({ success: false, message: "Address must be text up to 300 characters." });
    }
    req.member.officeAddress = address.trim();
    await req.member.save({ validateBeforeSave: false });
    res.json({ success: true, officeAddress: req.member.officeAddress });
  } catch (err) {
    console.error("Address error:", err.message);
    res.status(500).json({ success: false, message: "Could not save address." });
  }
});

// ─── GET /api/auth/member-me ──────────────────────────────────────────────────
router.get("/member-me", protectMember, (req, res) => {
  res.json({
    success: true,
    member: {
      id:    req.member._id,
      name:  req.member.name,
      phone: req.member.phone,
    },
  });
});

module.exports = router;