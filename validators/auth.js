const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/;

export function validateLoginInput(body) {
  if (!body) return "Invalid JSON request body";
  if (!body.email || !body.password) {
    return "Email and password are required";
  }
  return null;
}

export function validateRegistrationInput(body) {
  if (!body) return "Invalid JSON body";

  const { name, email, password } = body;

  if (!name || typeof name !== "string" || name.trim().length < 2) {
    return "Full name is required (minimum 2 characters)";
  }

  if (!email || typeof email !== "string") {
    return "Valid email address is required";
  }

  if (!emailRegex.test(email.trim().toLowerCase())) {
    return "Please provide a valid email address";
  }

  if (!password || typeof password !== "string" || password.length < 6) {
    return "Password must be at least 6 characters long";
  }

  return null;
}
