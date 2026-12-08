const PRODUCT_UPDATE_FIELDS = new Set([
  "name",
  "slug",
  "description",
  "shortDescription",
  "category",
  "brand",
  "price",
  "originalPrice",
  "images",
  "sizes",
  "colors",
  "SKU",
  "stock",
  "variants",
  "status",
  "isFeatured",
  "isNewArrival",
  "isBestSeller",
  "tags",
]);

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isNonNegativeInteger(value) {
  if (
    (typeof value !== "number" && typeof value !== "string") ||
    (typeof value === "string" && value.trim() === "")
  ) {
    return false;
  }
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0;
}

function isNonNegativeNumber(value) {
  if (
    (typeof value !== "number" && typeof value !== "string") ||
    (typeof value === "string" && value.trim() === "")
  ) {
    return false;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0;
}

export function validateProductPatch(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Invalid JSON request body";
  }

  const fields = Object.keys(body);
  if (fields.length === 0) return "At least one product field is required";
  if (fields.some((field) => !PRODUCT_UPDATE_FIELDS.has(field))) {
    return "Request contains unsupported product fields";
  }

  if (
    body.name !== undefined &&
    (typeof body.name !== "string" ||
      body.name.trim().length < 2 ||
      body.name.trim().length > 150)
  ) {
    return "Product name must be between 2 and 150 characters";
  }
  if (
    body.slug !== undefined &&
    typeof body.slug !== "string"
  ) {
    return "Product slug must be a string";
  }
  if (
    body.description !== undefined &&
    !isNonEmptyString(body.description)
  ) {
    return "Product description is required";
  }
  if (
    body.shortDescription !== undefined &&
    (typeof body.shortDescription !== "string" ||
      body.shortDescription.length > 300)
  ) {
    return "Short description cannot exceed 300 characters";
  }
  if (
    body.category !== undefined &&
    !isNonEmptyString(body.category)
  ) {
    return "Product category is required";
  }
  if (body.brand !== undefined && typeof body.brand !== "string") {
    return "Product brand must be a string";
  }
  if (
    body.price !== undefined &&
    !isNonNegativeNumber(body.price)
  ) {
    return "Valid selling price greater than or equal to 0 is required";
  }
  if (
    body.originalPrice !== undefined &&
    body.originalPrice !== null &&
    body.originalPrice !== "" &&
    !isNonNegativeNumber(body.originalPrice)
  ) {
    return "Original price must be a non-negative number";
  }
  if (
    body.images !== undefined &&
    (!Array.isArray(body.images) ||
      body.images.length === 0 ||
      body.images.some(
        (image) =>
          !(typeof image === "string" && image.trim()) &&
          !(image &&
            typeof image === "object" &&
            typeof image.url === "string" &&
            image.url.trim()),
      ))
  ) {
    return "At least one valid product image is required";
  }
  for (const field of ["sizes", "colors", "tags"]) {
    if (
      body[field] !== undefined &&
      (!Array.isArray(body[field]) ||
        body[field].some((value) => typeof value !== "string"))
    ) {
      return `Product ${field} must be a list of strings`;
    }
  }
  if (body.SKU !== undefined && !isNonEmptyString(body.SKU)) {
    return "Master SKU is required";
  }
  if (body.stock !== undefined && !isNonNegativeInteger(body.stock)) {
    return "Stock must be a non-negative whole number";
  }
  if (
    body.variants !== undefined &&
    (!Array.isArray(body.variants) ||
      body.variants.some(
        (variant) =>
          !variant ||
          typeof variant !== "object" ||
          (variant.size !== undefined && typeof variant.size !== "string") ||
          (variant.color !== undefined && typeof variant.color !== "string") ||
          (variant.sku !== undefined && typeof variant.sku !== "string") ||
          !isNonNegativeInteger(variant.stock),
      ))
  ) {
    return "Every product variant must have a valid non-negative stock quantity";
  }
  if (
    body.status !== undefined &&
    !["active", "draft", "archived"].includes(body.status)
  ) {
    return "Product status must be active, draft, or archived";
  }
  for (const field of ["isFeatured", "isNewArrival", "isBestSeller"]) {
    if (body[field] !== undefined && typeof body[field] !== "boolean") {
      return `${field} must be a boolean`;
    }
  }

  return null;
}

export function validateNewProductInput(body) {
  const validationError = validateProductPatch(body);
  if (validationError) return validationError;

  if (typeof body.name !== "string" || body.name.trim().length < 2) {
    return "Product name is required (minimum 2 characters)";
  }
  if (!isNonEmptyString(body.description)) {
    return "Product description is required";
  }
  if (!isNonEmptyString(body.category)) {
    return "Product category is required";
  }
  if (!isNonEmptyString(body.SKU)) {
    return "Master SKU is required";
  }
  if (
    body.price === undefined ||
    !Number.isFinite(Number(body.price)) ||
    Number(body.price) < 0
  ) {
    return "Valid selling price greater than or equal to 0 is required";
  }
  if (!Array.isArray(body.images) || body.images.length === 0) {
    return "At least one product image is required";
  }
  return null;
}
