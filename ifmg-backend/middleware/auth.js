const jwt    = require("jsonwebtoken");
const Admin   = require("../models/Admin");
const Member  = require("../models/Member");

// ─── Admin guard ──────────────────────────────────────────────────────────────
const protect = async (req, res, next) => {
  try {
    // 1. Get token from header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ success: false, message: "Not authorized. No token provided." });
    }

    const token = authHeader.split(" ")[1];

    // 2. Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // A member token must never work as an admin token
    if (decoded.role === "member") {
      return res.status(401).json({ success: false, message: "Admin access only." });
    }

    // 3. Find admin
    const admin = await Admin.findById(decoded.id);
    if (!admin) {
      return res.status(401).json({ success: false, message: "Admin no longer exists." });
    }

    req.admin = admin;
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ success: false, message: "Token expired. Please log in again." });
    }
    return res.status(401).json({ success: false, message: "Invalid token." });
  }
};

// ─── Member guard ─────────────────────────────────────────────────────────────
const protectMember = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ success: false, message: "Not authorized. Please log in." });
    }

    const decoded = jwt.verify(authHeader.split(" ")[1], process.env.JWT_SECRET);

    if (decoded.role !== "member") {
      return res.status(401).json({ success: false, message: "Members only." });
    }

    const member = await Member.findById(decoded.id);
    if (!member || !member.isActive) {
      return res.status(401).json({ success: false, message: "Member no longer exists." });
    }

    req.member = member;
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ success: false, message: "Token expired. Please log in again." });
    }
    return res.status(401).json({ success: false, message: "Invalid token." });
  }
};

module.exports = { protect, protectMember };