import mongoose from "mongoose";
import connectDB from "../lib/db.js";
import User from "../models/User.js";
import Role from "../models/Role.js";
import RbacBootstrap from "../models/RbacBootstrap.js";
import { seedBuiltInRoles } from "../services/rbac/roles.service.js";

const BOOTSTRAP_ID = "initial-super-admin";

async function main() {
  const bootstrapEmail = process.env.SUPER_ADMIN_BOOTSTRAP_EMAIL
    ?.trim()
    .toLowerCase();

  if (!bootstrapEmail) {
    throw new Error(
      "Set SUPER_ADMIN_BOOTSTRAP_EMAIL to the existing trusted admin account before running this one-time bootstrap.",
    );
  }

  await connectDB();

  const user = await User.findOne({
    email: bootstrapEmail,
    role: "admin",
    isActive: { $ne: false },
  });
  if (!user) {
    throw new Error(
      "The configured email must belong to an existing active admin account. No account was created.",
    );
  }

  await seedBuiltInRoles();
  const superAdminRole = await Role.findOne({ systemKey: "super_admin" });
  if (!superAdminRole) {
    throw new Error("The Super Admin role could not be initialized.");
  }

  const otherSuperAdmin = await User.findOne({
    roleId: superAdminRole._id,
    _id: { $ne: user._id },
  }).lean();
  if (otherSuperAdmin) {
    throw new Error(
      "A different account is already assigned as Super Admin; refusing to replace it.",
    );
  }

  const bootstrap = await RbacBootstrap.findOneAndUpdate(
    { _id: BOOTSTRAP_ID },
    {
      $setOnInsert: {
        user: user._id,
        email: bootstrapEmail,
        claimedAt: new Date(),
      },
    },
    { upsert: true, new: true },
  );
  if (
    bootstrap.user.toString() !== user._id.toString() ||
    bootstrap.email !== bootstrapEmail
  ) {
    throw new Error(
      "The one-time Super Admin bootstrap has already been claimed by another account.",
    );
  }

  const previousRoleId = user.roleId?.toString() || null;
  if (previousRoleId !== superAdminRole._id.toString()) {
    await Role.updateOne(
      { _id: superAdminRole._id },
      { $inc: { assignedUserCount: 1 } },
    );
    try {
      user.roleId = superAdminRole._id;
      await user.save();
    } catch (error) {
      await Role.updateOne(
        { _id: superAdminRole._id, assignedUserCount: { $gt: 0 } },
        { $inc: { assignedUserCount: -1 } },
      );
      throw error;
    }

    if (previousRoleId) {
      await Role.updateOne(
        { _id: previousRoleId, assignedUserCount: { $gt: 0 } },
        { $inc: { assignedUserCount: -1 } },
      );
    }
  }

  if (!bootstrap.completedAt) {
    bootstrap.completedAt = new Date();
    await bootstrap.save();
  }

  console.log(`Super Admin bootstrap complete for ${bootstrapEmail}.`);
}

main()
  .catch((error) => {
    console.error("Super Admin bootstrap failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
