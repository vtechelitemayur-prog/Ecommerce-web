import { createUser, findUserByEmail } from "@/services/users/users.service";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { validateRegistrationInput } from "@/validators/auth";

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);

    const validationError = validateRegistrationInput(body);
    if (validationError) return jsonError(validationError, 400);
    const { name, email, password } = body;

    const normalizedEmail = email.trim().toLowerCase();

    // Check for duplicate email
    const existingUser = await findUserByEmail(normalizedEmail);
    if (existingUser) {
      return jsonError(
        "An account with this email address already exists. Please sign in instead.",
        409
      );
    }

    // Always enforce "customer" role for public registration
    const newUser = await createUser({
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
