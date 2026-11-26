import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { jsonError, jsonSuccess } from "@/lib/auth";

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);

    if (!body) {
      return jsonError("Invalid JSON body", 400);
    }

    const { name, email, password } = body;

    // Field validation
    if (!name || typeof name !== "string" || name.trim().length < 2) {
      return jsonError("Full name is required (minimum 2 characters)", 400);
    }

    if (!email || typeof email !== "string") {
      return jsonError("Valid email address is required", 400);
    }

    const normalizedEmail = email.trim().toLowerCase();
    const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/;
    if (!emailRegex.test(normalizedEmail)) {
      return jsonError("Please provide a valid email address", 400);
    }

    if (!password || typeof password !== "string" || password.length < 6) {
      return jsonError("Password must be at least 6 characters long", 400);
    }

    await connectDB();

    // Check for duplicate email
    const existingUser = await User.findOne({ email: normalizedEmail }).lean();
    if (existingUser) {
      return jsonError(
        "An account with this email address already exists. Please sign in instead.",
        409
      );
    }

    // Always enforce "customer" role for public registration
    const newUser = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: password,
      role: "customer",
    });

    return jsonSuccess(
      {
        message: "Customer account created successfully",
        user: newUser.toSafeObject(),
      },
      201
    );
  } catch (error) {
    console.error("[Register API Error]:", error);

    if (error.code === 11000) {
      return jsonError("An account with this email already exists", 409);
    }

    return jsonError("Internal server error during registration", 500);
  }
}
