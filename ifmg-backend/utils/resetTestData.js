// ⚠️  FOR TESTING ONLY.
//  1) Gives EVERY member the password  test1234
//  2) Deletes ALL work (Work Board + Leaderboard), ALL announcements
//     and ALL alerts (notifications).
//
// It works on whatever database MONGODB_URI in your .env points to.
// Deleted data CANNOT be brought back.
//
// Run:  node utils/resetTestData.js
require("dotenv").config();
const mongoose     = require("mongoose");
const readline     = require("readline");
const Member       = require("../models/Member");
const Job          = require("../models/Job");
const Announcement = require("../models/Announcement");
const Notification = require("../models/Notification");

const TEST_PASSWORD = "test1234";   // must be 8+ characters

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (a) => { rl.close(); resolve(a); }));
}

(async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const dbName = mongoose.connection.name;

    const [members, jobs, anns, notes] = await Promise.all([
      Member.countDocuments(),
      Job.countDocuments(),
      Announcement.countDocuments(),
      Notification.countDocuments(),
    ]);

    console.log(`\nDatabase: ${dbName}`);
    console.log(`  Members getting password "${TEST_PASSWORD}": ${members}`);
    console.log(`  Work to DELETE:          ${jobs}`);
    console.log(`  Announcements to DELETE: ${anns}`);
    console.log(`  Alerts to DELETE:        ${notes}\n`);

    const answer = await ask('Type YES (capital letters) to continue: ');
    if (answer.trim() !== "YES") {
      console.log("Cancelled. Nothing was changed.");
      process.exit(0);
    }

    // 1) Passwords (saved one by one so they are hashed properly)
    const all = await Member.find().select("+password +loginAttempts +lockUntil");
    for (const m of all) {
      m.password      = TEST_PASSWORD;   // hashed by the model
      m.loginAttempts = 0;
      m.lockUntil     = undefined;
      await m.save({ validateBeforeSave: false });
    }

    // 2) Clear the data
    await Job.deleteMany({});
    await Announcement.deleteMany({});
    await Notification.deleteMany({});

    console.log(`\n✅ Done. ${all.length} members now use the password: ${TEST_PASSWORD}`);
    console.log("✅ Work Board, Leaderboard, Announcements and Alerts are cleared.");
    process.exit(0);
  } catch (err) {
    console.log("❌ Failed:", err.message);
    process.exit(1);
  }
})();