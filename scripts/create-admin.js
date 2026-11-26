/**
 * Trusted Admin Creation & Promotion CLI Script
 * Run via: node --env-file=.env.local scripts/create-admin.js <email> <password> <name>
 * Or simply: node --env-file=.env.local scripts/create-admin.js admin@mayurposhak.com
 */

import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.error("Error: MONGODB_URI is not set in environment");
  process.exit(1);
}

const email = process.argv[2] || "admin@mayurposhak.com";
const password = process.argv[3] || "Admin@Mayur2026!";
const name = process.argv[4] || "Mayur Admin";

async function main() {
  console.log(`Connecting to MongoDB at: ${MONGODB_URI}...`);
  await mongoose.connect(MONGODB_URI);
  console.log("Connected successfully.");

  // Import User model
  const { default: User } = await import("../models/User.js");

  const normalizedEmail = email.trim().toLowerCase();
  let user = await User.findOne({ email: normalizedEmail });

  if (user) {
    console.log(`Existing user found with email: ${normalizedEmail}`);
    user.role = "admin";
    if (password) {
      user.password = password; // Will be hashed by pre-save hook
    }
    await user.save();
    console.log(`User ${normalizedEmail} successfully promoted to ADMIN role.`);
  } else {
    console.log(`Creating new Admin user: ${normalizedEmail}...`);
    user = await User.create({
      name,
      email: normalizedEmail,
      password,
      role: "admin",
    });
    console.log(`Admin user successfully created with email: ${normalizedEmail}`);
  }

  console.log("\n--- Admin Credentials ---");
  console.log(`Name:  ${user.name}`);
  console.log(`Email: ${user.email}`);
  console.log(`Role:  ${user.role}`);
  console.log("-------------------------\n");

  await mongoose.disconnect();
  console.log("Done.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Admin setup failed:", err);
  process.exit(1);
});
