export function validateNewProductInput(body) {
  if (!body) return "Invalid JSON request body";
  if (!body.name || typeof body.name !== "string" || body.name.trim().length < 2) {
    return "Product name is required (minimum 2 characters)";
  }
  if (!body.description || typeof body.description !== "string") {
    return "Product description is required";
  }
  if (!body.category || typeof body.category !== "string") {
    return "Product category is required";
  }
  if (typeof body.SKU !== "string" || !body.SKU.trim()) {
    return "Master SKU is required";
  }
  const price = Number(body.price);
  if (Number.isNaN(price) || price < 0) {
    return "Valid selling price greater than or equal to 0 is required";
  }
  if (!Array.isArray(body.images) || body.images.length === 0) {
    return "At least one product image is required";
  }
  return null;
}
