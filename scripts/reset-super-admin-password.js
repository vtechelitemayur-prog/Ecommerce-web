import crypto from "node:crypto";
import mongoose from "mongoose";
import connectDB from "../lib/db.js";
import User from "../models/User.js";
import Role from "../models/Role.js";
import RefreshSession from "../models/RefreshSession.js";

async function main() {
  const email = process.env.SUPER_ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();

  if (!email) {
    throw new Error(
      "Set SUPER_ADMIN_BOOTSTRAP_EMAIL in .env.local to the Super Admin account email.",
    );
  }

  await connectDB();

  const superAdminRole = await Role.findOne({ systemKey: "super_admin" });
  if (!superAdminRole) {
    throw new Error("The Super Admin role has not been initialized.");
  }

  const user = await User.findOne({
    email,
    role: "admin",
    roleId: superAdminRole._id,
  });
  if (!user) {
    throw new Error(
      "No active Super Admin account matches SUPER_ADMIN_BOOTSTRAP_EMAIL.",
    );
  }

  const temporaryPassword = crypto.randomBytes(18).toString("base64url");
  user.password = temporaryPassword;
  user.mustChangePassword = true;
  user.isActive = true;
  await user.save();

  await RefreshSession.updateMany(
    { user: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );

  console.log(`Super Admin password reset for ${email}.`);
  console.log("Temporary password (shown once):");
  console.log(temporaryPassword);
}

try {
  await main();
} catch (error) {
  console.error(`Super Admin password reset failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
