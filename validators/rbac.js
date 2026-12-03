import { PERMISSION_SET } from "../constants/permissions.js";

const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/;

export function validateRoleInput(body, { partial = false } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Invalid request body";
  }
  if (
    Object.keys(body).some(
      (field) => !["name", "description", "permissions"].includes(field),
    )
  ) {
    return "Request contains unsupported fields";
  }

  if (!partial || Object.hasOwn(body, "name")) {
    if (
      typeof body.name !== "string" ||
      body.name.trim().length < 2 ||
      body.name.trim().length > 60
    ) {
      return "Role name must be between 2 and 60 characters";
    }
  }

  if (Object.hasOwn(body, "description")) {
    if (
      typeof body.description !== "string" ||
      body.description.trim().length > 300
    ) {
      return "Role description must not exceed 300 characters";
    }
  } else if (!partial) {
    return "Role description must be a string";
  }

  if (!partial || Object.hasOwn(body, "permissions")) {
    if (
      !Array.isArray(body.permissions) ||
      new Set(body.permissions).size !== body.permissions.length ||
      body.permissions.some(
        (permission) =>
          typeof permission !== "string" || !PERMISSION_SET.has(permission),
      )
    ) {
      return "Select only valid, unique permissions";
    }
  }

  return null;
}

export function validateStaffUserInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Invalid request body";
  }
  if (
    Object.keys(body).some(
      (field) => !["name", "email", "roleId"].includes(field),
    )
  ) {
    return "Request contains unsupported fields";
  }
  if (typeof body.name !== "string" || body.name.trim().length < 2 || body.name.trim().length > 60) {
    return "Name must be between 2 and 60 characters";
  }
  if (
    typeof body.email !== "string" ||
    !emailRegex.test(body.email.trim().toLowerCase())
  ) {
    return "A valid email address is required";
  }
  if (typeof body.roleId !== "string" || !body.roleId.trim()) {
    return "A staff role is required";
  }
  return null;
}

export function validateUserPatch(body, allowedFields) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Invalid request body";
  }
  const fields = Object.keys(body);
  if (!fields.length || fields.some((field) => !allowedFields.includes(field))) {
    return "Request contains no changes or unsupported fields";
  }
  return null;
}

export function validateCustomerPatch(body) {
  return validateUserPatch(body, ["name"]);
}
