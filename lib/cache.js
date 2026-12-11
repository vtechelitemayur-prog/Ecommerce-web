/**
 * lib/cache.js
 *
 * Application-level Redis cache for frequently requested public data
 * (category lists, product listings, featured products, public coupons,
 * product reviews). Built on the zero-dependency client in `lib/redis.js`.
 *
 * Every helper degrades gracefully: when Redis is unavailable the read helpers
 * report a miss, writes become no-ops, and the caller falls back to MongoDB.
 * Cache keys are namespaced (`mp:<namespace>:<suffix>`) so a write can blow
 * away a whole namespace with a single SCAN + DEL.
 */

import crypto from "node:crypto";
import { redisCommand } from "@/lib/redis";

const KEY_PREFIX = "mp";

export const CACHE_NS = {
  categories: "categories",
  products: "products",
  coupons: "coupons",
  reviews: "reviews",
};

/** Time-to-live (seconds) per namespace. */
export const CACHE_TTL = {
  categories: 300,
  products: 60,
  coupons: 300,
  reviews: 120,
};

/** Cache-Control header for cacheable public read responses. */
export const PUBLIC_CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=300, stale-while-revalidate=60",
};

export function buildCacheKey(namespace, ...parts) {
  const suffix = parts
    .filter((part) => part !== undefined && part !== null && part !== "")
    .map((part) => String(part))
    .join(":");
  return suffix
    ? `${KEY_PREFIX}:${namespace}:${suffix}`
    : `${KEY_PREFIX}:${namespace}:default`;
}

/** Stable short hash for query-signature based keys. */
export function hashCacheKey(value) {
  return crypto
    .createHash("sha1")
    .update(JSON.stringify(value))
    .digest("hex")
    .slice(0, 32);
}

/** Returns the parsed value, or `undefined` on a miss / Redis failure. */
export async function cacheGetJson(key) {
  const raw = await redisCommand("GET", key);
  if (typeof raw !== "string") return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export async function cacheSetJson(key, value, ttlSeconds) {
  try {
    const payload = JSON.stringify(value);
    if (typeof ttlSeconds === "number" && ttlSeconds > 0) {
      await redisCommand("SET", key, payload, "EX", String(ttlSeconds));
    } else {
      await redisCommand("SET", key, payload);
    }
  } catch {
    /* Cache writes must never break a request. */
  }
}

/**
 * Returns the cached value for `key`, otherwise runs `loader`, stores the
 * result with `ttlSeconds`, and returns it.
 */
export async function withCache(key, ttlSeconds, loader) {
  const cached = await cacheGetJson(key);
  if (cached !== undefined) return cached;

  const fresh = await loader();
  if (fresh !== undefined) {
    await cacheSetJson(key, fresh, ttlSeconds);
  }
  return fresh;
}

/**
 * Removes every key under the given namespace(s). Call this after a mutation
 * so the next read repopulates from the database.
 */
export async function invalidateCache(...namespaces) {
  try {
    for (const namespace of namespaces) {
      const match = `${KEY_PREFIX}:${namespace}:*`;
      let cursor = "0";
      do {
        const reply = await redisCommand(
          "SCAN",
          cursor,
          "MATCH",
          match,
          "COUNT",
          "200",
        );
        if (!Array.isArray(reply)) return;

        cursor = String(reply[0]);
        const keys = Array.isArray(reply[1]) ? reply[1] : [];
        if (keys.length > 0) {
          await redisCommand("DEL", ...keys);
        }
      } while (cursor !== "0");
    }
  } catch {
    /* Invalidation must never break a write. */
  }
}
