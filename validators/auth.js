const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/;

export function validateLoginInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Invalid JSON request body";
  }
  if (
    typeof body.email !== "string" ||
    !emailRegex.test(body.email.trim().toLowerCase())
  ) {
    return "Please provide a valid email address";
  }
  if (typeof body.password !== "string" || !body.password) {
    return "Email and password are required";
  }
  if (
    body.portal !== undefined &&
    body.portal !== "customer" &&
    body.portal !== "admin"
  ) {
    return "Invalid sign-in portal";
  }
  return null;
}

export function validateRegistrationInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Invalid JSON body";
  }

  const { name, email, password } = body;

  if (
    typeof name !== "string" ||
    name.trim().length < 2 ||
    name.trim().length > 60
  ) {
    return "Full name must be between 2 and 60 characters";
  }

  if (
    typeof email !== "string" ||
    email.length > 254 ||
    !emailRegex.test(email.trim().toLowerCase())
  ) {
    return "Please provide a valid email address";
  }

  if (!password || typeof password !== "string" || password.length < 6) {
    return "Password must be at least 6 characters long";
  }

  return null;
}
