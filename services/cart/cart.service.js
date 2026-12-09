import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Cart from "@/models/Cart";
import Product from "@/models/Product";

const MAX_ITEM_QUANTITY = 99;

/**
 * Normalizes an untrusted cart payload into a de-duplicated list of
 * { product, size, color, quantity } entries keyed by product + variant.
 * Returns null when the payload is not a valid array.
 */
export function normalizeCartPayload(rawItems) {
  if (!Array.isArray(rawItems)) return null;

  const map = new Map();
  for (const raw of rawItems) {
    if (!raw || typeof raw !== "object") continue;

    const product = String(raw.productId || raw._id || raw.id || "").trim();
    if (!mongoose.Types.ObjectId.isValid(product)) continue;

    const size = raw.selectedSize || raw.size || null;
    const color = raw.selectedColor || raw.color || null;
    const quantity = Math.min(
      MAX_ITEM_QUANTITY,
      Math.max(1, Math.floor(Number(raw.quantity) || 1)),
    );
    const key = `${product}|${size || ""}|${color || ""}`;

    if (map.has(key)) {
      const existing = map.get(key);
      existing.quantity = Math.min(
        MAX_ITEM_QUANTITY,
        existing.quantity + quantity,
      );
    } else {
      map.set(key, { product, size, color, quantity });
    }
  }

  return [...map.values()];
}

/** Loads the cart document for a user, or null when none exists. */
export async function loadCart(userId) {
  await connectDB();
  return Cart.findOne({ user: userId });
}

/**
 * Replaces the stored cart with the given payload. Prices are taken from the
 * current Product records so the server remains the source of truth. Never
 * touches product stock.
 */
export async function saveCart(userId, rawItems) {
  const normalized = normalizeCartPayload(rawItems);
  if (!normalized) return null;

  await connectDB();
  const productIds = [...new Set(normalized.map((item) => item.product))];
  const products = productIds.length
    ? await Product.find({ _id: { $in: productIds } })
        .select("_id price")
        .lean()
    : [];
  const priceById = new Map(
    products.map((product) => [
      product._id.toString(),
      Number(product.price) || 0,
    ]),
  );

  const items = normalized
    .filter((item) => priceById.has(item.product))
    .map((item) => ({
      product: item.product,
      size: item.size,
      color: item.color,
      quantity: item.quantity,
      price: priceById.get(item.product),
    }));

  return Cart.findOneAndUpdate(
    { user: userId },
    { $set: { items } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );
}

/** Removes a single cart item by its subdocument id. Leaves other items intact. */
export async function removeCartItem(userId, itemId) {
  await connectDB();
  const cart = await Cart.findOne({ user: userId });
  if (!cart) return null;

  const target = String(itemId);
  const nextItems = cart.items.filter(
    (item) => item._id.toString() !== target,
  );
  if (nextItems.length !== cart.items.length) {
    cart.items = nextItems;
    await cart.save();
  }
  return cart;
}

/** Removes every item from the user's cart. */
export async function emptyCart(userId) {
  await connectDB();
  return Cart.findOneAndUpdate(
    { user: userId },
    { $set: { items: [] } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );
}

async function loadProductsForCart(cart) {
  const productIds = (cart?.items || []).map((item) => item.product);
  if (!productIds.length) return new Map();

  const products = await Product.find({ _id: { $in: productIds } });
  return new Map(products.map((product) => [product._id.toString(), product]));
}

function toIsoString(value) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : String(value);
}

/**
 * Storefront representation. Each item is the full safe product object plus the
 * selected variant, quantity and a cartKey, so the existing storefront cart,
 * checkout and coupon flows keep working unchanged.
 */
export async function buildStorefrontCart(cart) {
  if (!cart || !cart.items?.length) {
    return { items: [], totalValue: 0, updatedAt: toIsoString(cart?.updatedAt) };
  }

  const productById = await loadProductsForCart(cart);
  const items = [];

  for (const item of cart.items) {
    const product = productById.get(item.product.toString());
    if (!product) continue;

    const safe = product.toSafeObject();
    const selectedSize = item.size || null;
    const selectedColor = item.color || null;
    items.push({
      ...safe,
      quantity: item.quantity,
      selectedSize,
      selectedColor,
      price: Number(product.price) || 0,
      cartKey: `${safe.id}-${selectedSize}-${selectedColor}`,
      cartItemId: item._id.toString(),
    });
  }

  return {
    items,
    totalValue: items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    ),
    updatedAt: toIsoString(cart.updatedAt),
  };
}

/**
 * Compact admin representation with display-ready fields and a line total per
 * item. Read-only — no quantity controls or stock side effects.
 */
export async function buildAdminCart(cart) {
  const base = await buildStorefrontCart(cart);
  const items = base.items.map((item) => ({
    cartItemId: item.cartItemId,
    productId: item.id,
    slug: item.slug,
    name: item.name,
    image: item.image,
    size: item.selectedSize,
    color: item.selectedColor,
    quantity: item.quantity,
    price: item.price,
    lineTotal: Number((item.price * item.quantity).toFixed(2)),
  }));

  return {
    items,
    totalValue: Number(base.totalValue.toFixed(2)),
    updatedAt: base.updatedAt,
  };
}
