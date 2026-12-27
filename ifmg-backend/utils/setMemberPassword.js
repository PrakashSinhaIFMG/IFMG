/**
 * Set (or reset) a member's login password from the terminal.
 *
 * Usage (run inside ifmg-backend):
 *   node utils/setMemberPassword.js <phone> <newPassword>
 *
 * Example:
 *   node utils/setMemberPassword.js 9876543210 mypass123
 *
 * To run it on the live database, put the live MONGODB_URI in your .env
 * (or use the Render Shell, where it is already set).
 */
require("dotenv").config();
const mongoose = require("mongoose");
const Member   = require("../models/Member");

async function main() {
  const [phoneArg, password] = process.argv.slice(2);

  if (!phoneArg || !password) {
    console.log("Usage: node utils/setMemberPassword.js <phone> <newPassword>");
    process.exit(1);
  }
  if (password.length < 6) {
    console.log("❌ Password must be at least 6 characters.");
    process.exit(1);
  }

  const digits = String(phoneArg).replace(/\D/g, "").slice(-10);
  if (digits.length < 10) {
    console.log("❌ Enter a valid 10 digit phone number.");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI);

  const phoneRegex = new RegExp(digits.split("").join("\\D*") + "\\D*$");
  const members = await Member.find({ phone: phoneRegex, isActive: true });

  if (members.length === 0) {
    console.log("❌ No active member found with that phone number.");
    process.exit(1);
  }
  if (members.length > 1) {
    console.log("⚠️  More than one member has this phone number:");
    members.forEach(m => console.log(`   - ${m.name} (${m.phone})`));
    console.log("Fix the duplicate first, then run this again.");
    process.exit(1);
  }

  const member = members[0];
  member.password = password; // hashed by the pre-save hook
  await member.save({ validateBeforeSave: false });

  console.log(`✅ Password set for ${member.name} (${member.phone})`);
  process.exit(0);
}

main().catch(err => {
  console.error("❌ Failed:", err.message);
  process.exit(1);
});