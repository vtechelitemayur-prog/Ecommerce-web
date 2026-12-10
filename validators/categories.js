function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function normalizeImageUrl(image) {
  if (typeof image === "string") return image.trim();
  if (image && typeof image === "object" && typeof image.url === "string") {
    return image.url.trim();
  }
  return "";
}

/**
 * Validates the payload for creating a category.
 * Returns an error message string, or null when valid.
 */
export function validateCategoryInput(body) {
  if (!body || typeof body !== "object") {
    return "Invalid category payload";
  }

  if (!isNonEmptyString(body.name)) {
    return "Category name is required";
  }

  const trimmedName = body.name.trim();
  if (trimmedName.length < 2) {
    return "Category name must be at least 2 characters long";
  }
  if (trimmedName.length > 100) {
    return "Category name cannot exceed 100 characters";
  }

  if (!isNonEmptyString(normalizeImageUrl(body.image))) {
    return "Category image is required";
  }

  if (body.isActive !== undefined && typeof body.isActive !== "boolean") {
    return "isActive must be a boolean value";
  }

  return null;
}

/**
 * Validates a partial update payload for a category.
 * Returns an error message string, or null when valid.
 */
export function validateCategoryPatch(body) {
  if (!body || typeof body !== "object") {
    return "Invalid category payload";
  }

  if (body.name !== undefined) {
    if (!isNonEmptyString(body.name)) {
      return "Category name is required";
    }
    const trimmedName = body.name.trim();
    if (trimmedName.length < 2) {
      return "Category name must be at least 2 characters long";
    }
    if (trimmedName.length > 100) {
      return "Category name cannot exceed 100 characters";
    }
  }

  if (body.image !== undefined && !isNonEmptyString(normalizeImageUrl(body.image))) {
    return "Category image is required";
  }

  if (body.isActive !== undefined && typeof body.isActive !== "boolean") {
    return "isActive must be a boolean value";
  }

  return null;
}
