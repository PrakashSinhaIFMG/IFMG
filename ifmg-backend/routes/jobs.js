const express  = require("express");
const mongoose = require("mongoose");
const Job          = require("../models/Job");
const Member       = require("../models/Member");
const Notification = require("../models/Notification");
const { protectMember } = require("../middleware/auth");
const { pushToMember }  = require("../utils/push");

const router = express.Router();

// Send an alert to a member. Never breaks the main action if it fails.
async function notify(memberId, type, message, jobId) {
  try {
    await Notification.create({ member: memberId, type, message, job: jobId });
    // Also show it in the phone's notification bar
    pushToMember(memberId, { title: "IFMG", body: message, tag: `job-${jobId || type}`, url: "/" });
  } catch (err) {
    console.error("Notification failed:", err.message);
  }
}

const rupees = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

// ─── GET /api/jobs/feed ───────────────────────────────────────────────────────
// PUBLIC (no login): all work given between members, newest first.
// To hide payment amounts from the public, delete the "amount" line below.
router.get("/feed", async (req, res) => {
  try {
    const jobs = await Job.find()
      .sort({ createdAt: -1 })
      .limit(200)
      .populate({ path: "givenBy",    select: "name city", populate: { path: "city", select: "name" } })
      .populate({ path: "assignedTo", select: "name city", populate: { path: "city", select: "name" } });

    const feed = jobs.map((j) => ({
      _id:           j._id,
      title:         j.title,
      description:   j.description,
      amount:        j.amount,
      status:        j.status,
      paymentStatus: j.paymentStatus,
      createdAt:     j.createdAt,
      updatedAt:     j.updatedAt,
      givenBy:       j.givenBy    ? { _id: j.givenBy._id,    name: j.givenBy.name,    city: j.givenBy.city?.name }    : null,
      assignedTo:    j.assignedTo ? { _id: j.assignedTo._id, name: j.assignedTo.name, city: j.assignedTo.city?.name } : null,
    }));

    res.json({ success: true, count: feed.length, jobs: feed });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to load group work." });
  }
});

// ─── GET /api/jobs/leaderboard ────────────────────────────────────────────────
// PUBLIC (no login): who gave the most work. Cancelled work is not counted.
router.get("/leaderboard", async (req, res) => {
  try {
    const rows = await Job.aggregate([
      { $match: { status: { $ne: "cancelled" } } },
      {
        $group: {
          _id:         "$givenBy",
          jobsGiven:   { $sum: 1 },
          totalAmount: { $sum: "$amount" },
        },
      },
      { $sort: { jobsGiven: -1, totalAmount: -1 } },
      { $limit: 50 },
      { $lookup: { from: "members", localField: "_id", foreignField: "_id", as: "member" } },
      { $unwind: "$member" },
      {
        $project: {
          _id:         0,
          memberId:    "$_id",
          name:        "$member.name",
          jobsGiven:   1,
          totalAmount: 1,
        },
      },
    ]);

    res.json({ success: true, leaderboard: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to load leaderboard." });
  }
});

// ─── POST /api/jobs ───────────────────────────────────────────────────────────
// Logged-in member gives work to another member
router.post("/", protectMember, async (req, res) => {
  try {
    const { title, description, assignedTo, amount } = req.body;

    if (typeof title !== "string" || typeof assignedTo !== "string" ||
        (description !== undefined && description !== null && typeof description !== "string")) {
      return res.status(400).json({ success: false, message: "Invalid data." });
    }
    if (title.trim().length > 120 || (description && description.length > 1000)) {
      return res.status(400).json({ success: false, message: "Title or description is too long." });
    }
    if (!title || !assignedTo || amount === undefined || amount === "") {
      return res.status(400).json({ success: false, message: "Title, member and amount are required." });
    }
    if (!mongoose.Types.ObjectId.isValid(assignedTo)) {
      return res.status(400).json({ success: false, message: "Invalid member." });
    }
    if (String(assignedTo) === String(req.member._id)) {
      return res.status(400).json({ success: false, message: "You cannot give work to yourself." });
    }
    if (Number.isNaN(Number(amount)) || Number(amount) < 0 || Number(amount) > 10000000) {
      return res.status(400).json({ success: false, message: "Amount must be a valid number." });
    }

    const worker = await Member.findById(assignedTo);
    if (!worker || !worker.isActive) {
      return res.status(404).json({ success: false, message: "Member not found." });
    }

    const job = await Job.create({
      title,
      description,
      amount: Number(amount),
      givenBy:    req.member._id,
      assignedTo: worker._id,
    });

    await notify(
      worker._id, "assigned",
      `${req.member.name} gave you new work: "${job.title}" (${rupees(job.amount)})`,
      job._id
    );

    res.status(201).json({ success: true, job });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to create job." });
  }
});

// ─── GET /api/jobs ────────────────────────────────────────────────────────────
// Members only: the Work Board list. Optional filters: ?status= & ?paymentStatus=
router.get("/", protectMember, async (req, res) => {
  try {
    const filter = {};
    // Only plain text is accepted here (blocks injection tricks)
    if (typeof req.query.status === "string" && req.query.status)               filter.status = req.query.status;
    if (typeof req.query.paymentStatus === "string" && req.query.paymentStatus) filter.paymentStatus = req.query.paymentStatus;

    const jobs = await Job.find(filter)
      .sort({ createdAt: -1 })
      .populate("givenBy", "name")
      .populate("assignedTo", "name");

    res.json({ success: true, count: jobs.length, jobs });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to load jobs." });
  }
});

// ─── PATCH /api/jobs/:id/status ───────────────────────────────────────────────
// Worker: assigned -> accepted -> completed
// Giver : assigned -> cancelled
router.patch("/:id/status", protectMember, async (req, res) => {
  try {
    const { status } = req.body;
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid job." });
    }
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ success: false, message: "Job not found." });

    const me       = String(req.member._id);
    const isWorker = String(job.assignedTo) === me;
    const isGiver  = String(job.givenBy) === me;
    const myName   = req.member.name;

    if (status === "accepted" && isWorker && job.status === "assigned") {
      job.status = "accepted";
      await job.save();
      await notify(job.givenBy, "accepted", `${myName} accepted your work "${job.title}"`, job._id);

    } else if (status === "completed" && isWorker && job.status === "accepted") {
      job.status = "completed";
      await job.save();
      await notify(
        job.givenBy, "completed",
        `${myName} completed "${job.title}". Please make the payment of ${rupees(job.amount)}.`,
        job._id
      );

    } else if (status === "cancelled" && isGiver && job.status === "assigned") {
      job.status = "cancelled";
      await job.save();
      await notify(job.assignedTo, "cancelled", `${myName} cancelled the work "${job.title}"`, job._id);

    } else {
      return res.status(403).json({ success: false, message: "You cannot make this change." });
    }

    res.json({ success: true, job });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to update job." });
  }
});

// ─── PATCH /api/jobs/:id/payment ──────────────────────────────────────────────
// Only the person who gave the work can mark it paid (after it is completed)
router.patch("/:id/payment", protectMember, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid job." });
    }
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ success: false, message: "Job not found." });

    if (String(job.givenBy) !== String(req.member._id)) {
      return res.status(403).json({ success: false, message: "Only the person who gave the work can mark it paid." });
    }
    if (job.status !== "completed") {
      return res.status(400).json({ success: false, message: "Work is not completed yet." });
    }

    job.paymentStatus = "paid";
    await job.save();

    await notify(
      job.assignedTo, "paid",
      `${req.member.name} marked "${job.title}" as paid (${rupees(job.amount)}) 💰`,
      job._id
    );

    res.json({ success: true, job });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to update payment." });
  }
});

module.exports = router;