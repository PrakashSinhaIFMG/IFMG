const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const sanitize  = require("./middleware/sanitize");
require("dotenv").config();

const authRoutes          = require("./routes/auth");
const cityRoutes          = require("./routes/cities");
const memberRoutes        = require("./routes/members");
const documentRoutes      = require("./routes/documents");
const appRoutes           = require("./routes/applications");
const jobRoutes           = require("./routes/jobs");
const notificationRoutes  = require("./routes/notifications");
const announcementRoutes  = require("./routes/announcements");
const pushRoutes          = require("./routes/push");

const app = express();

// Hide the "Express" label and trust Render's proxy so rate limits see each
// person's real IP address (not Render's)
app.disable("x-powered-by");
app.set("trust proxy", 1);

// ─── CORS ─────────────────────────────────────────────────────────────────────
const allowedOrigins = [
  "http://localhost:3001",
  "http://localhost:3000",
  "http://127.0.0.1:3001",
  "http://127.0.0.1:3000",
  // Add your Vercel production URL after first deploy, e.g.:
  "https://ifmg-one.vercel.app",
];

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, Render health checks)
    if (!origin) return callback(null, true);
    // Allow explicitly listed origins
    if (allowedOrigins.includes(origin)) return callback(null, true);
    // Allow if FRONTEND_URL env var matches
    if (process.env.FRONTEND_URL && origin === process.env.FRONTEND_URL) {
      return callback(null, true);
    }
    callback(new Error(`CORS: origin ${origin} not allowed`));
  },
  credentials: true,
}));

// ─── Security & Middleware ────────────────────────────────────────────────────
app.use(helmet());
app.use(morgan("dev"));
// Small limit: real file uploads go through multer, not JSON
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));
app.use(sanitize);

// ─── Rate Limiting ────────────────────────────────────────────────────────────
// Raised to 600 because logged-in members check for new alerts every 30 seconds.
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  message: { success: false, message: "Too many requests, please try again later." },
});
app.use("/api/", limiter);

// Only the login routes are limited strictly. Checking an existing login
// (me / member-me) is not counted.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { success: false, message: "Too many login attempts, please try again later." },
});
app.use("/api/auth/login",        authLimiter);
app.use("/api/auth/member-login", authLimiter);
app.use("/api/auth/change-password", authLimiter);
app.use("/api/auth/member-change-password", authLimiter);

// Slow down spam: file uploads and new join applications
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 60,
  message: { success: false, message: "Too many uploads. Please try again later." },
});
app.use("/api/documents/upload", uploadLimiter);

const applyLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 60,
  message: { success: false, message: "Too many requests. Please try again later." },
});
app.use("/api/applications", (req, res, next) =>
  req.method === "POST" ? applyLimiter(req, res, next) : next()
);

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use("/api/auth",          authRoutes);
app.use("/api/cities",        cityRoutes);
app.use("/api/members",       memberRoutes);
app.use("/api/documents",     documentRoutes);
app.use("/api/applications",  appRoutes);
app.use("/api/jobs",          jobRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/announcements", announcementRoutes);
app.use("/api/push",          pushRoutes);

// Health check
app.get("/api/health", (req, res) => {
  res.json({ success: true, message: "IFMG API is running", timestamp: new Date() });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  const status = err.status || 500;
  res.status(status).json({
    success: false,
    // Never show internal error details to the public on the live server
    message:
      status >= 500 && process.env.NODE_ENV === "production"
        ? "Internal server error"
        : err.message || "Internal server error",
  });
});

// ─── Database & Start ─────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("✅ MongoDB Atlas connected");
    app.listen(PORT, () => console.log(`🚀 IFMG Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error("❌ MongoDB connection failed:", err.message);
    process.exit(1);
  });

module.exports = app;