// Sets the ONE admin login.
//   node utils/setAdmin.js                 -> sets the email only
//   node utils/setAdmin.js MyNewPass123    -> sets the email AND the password
require("dotenv").config();
const mongoose = require("mongoose");
const Admin    = require("../models/Admin");

const EMAIL = "indiafirstmoversgroup@gmail.com";

(async () => {
  const password = process.argv[2];
  try {
    if (password && (password.length < 8 || password.length > 128)) {
      console.log("❌ Password must be 8 to 128 characters.");
      process.exit(1);
    }

    await mongoose.connect(process.env.MONGODB_URI);

    const admins = await Admin.find().select("+password");

    if (admins.length === 0) {
      if (!password) {
        console.log("❌ No admin exists yet. Run it with a password:");
        console.log("   node utils/setAdmin.js YourPassword123");
        process.exit(1);
      }
      await Admin.create({ name: "IFMG Admin", email: EMAIL, password });
      console.log(`✅ Admin created: ${EMAIL}`);
    } else {
      if (admins.length > 1) {
        console.log(`⚠️  ${admins.length} admins found. Updating the first one only.`);
      }
      const admin = admins[0];
      admin.email = EMAIL;
      if (password) admin.password = password;   // hashed automatically on save
      await admin.save({ validateBeforeSave: false });
      console.log(`✅ Admin email is now ${EMAIL}${password ? " and the password was updated." : "."}`);
    }
    process.exit(0);
  } catch (err) {
    console.log("❌ Failed:", err.message);
    process.exit(1);
  }
})();