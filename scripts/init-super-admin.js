import crypto from "node:crypto";
import mongoose from "mongoose";
import connectDB from "../lib/db.js";
import User from "../models/User.js";
import Role from "../models/Role.js";
import RbacBootstrap from "../models/RbacBootstrap.js";
import { seedBuiltInRoles } from "../services/rbac/roles.service.js";

const BOOTSTRAP_ID = "initial-super-admin";

async function main() {
  const email = process.env.SUPER_ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  if (!email) {
    throw new Error(
      "Set SUPER_ADMIN_BOOTSTRAP_EMAIL in .env.local before initializing Super Admin.",
    );
  }

  await connectDB();
  await seedBuiltInRoles();

  const superAdminRole = await Role.findOne({ systemKey: "super_admin" });
  if (!superAdminRole) {
    throw new Error("The Super Admin role could not be initialized.");
  }

  if (await RbacBootstrap.exists({ _id: BOOTSTRAP_ID })) {
    throw new Error("Super Admin bootstrap has already been used.");
  }
  if (await User.exists({ role: "admin" })) {
    throw new Error("An admin account already exists. Use the reset command instead.");
  }
  if (await User.exists({ email })) {
    throw new Error(
      "This email already belongs to an account. It must be promoted through the trusted database workflow.",
    );
  }

  const temporaryPassword = crypto.randomBytes(18).toString("base64url");
  const user = await User.create({
    name: "Super Admin",
    email,
    password: temporaryPassword,
    role: "admin",
    roleId: superAdminRole._id,
    isActive: true,
    mustChangePassword: true,
  });

  await Role.updateOne(
    { _id: superAdminRole._id },
    { $inc: { assignedUserCount: 1 } },
  );
  await RbacBootstrap.create({
    _id: BOOTSTRAP_ID,
    user: user._id,
    email,
    claimedAt: new Date(),
    completedAt: new Date(),
  });

  console.log(`Initial Super Admin created for ${email}.`);
  console.log("Temporary password (shown once):");
  console.log(temporaryPassword);
}

try {
  await main();
} catch (error) {
  console.error(`Initial Super Admin setup failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
