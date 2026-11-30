import mongoose from "mongoose";

/**
 * Global cached Mongoose connection for Next.js App Router.
 * Reuses the same connection across hot reloads in development
 * and across multiple requests in production (serverless warm instances).
 *
 * Root causes this file guards against:
 *  1. Missing MONGODB_URI → throws immediately with actionable message
 *  2. Missing database name in Atlas SRV URI → validated below
 *  3. DNS SRV failures (sandbox / restricted networks) → clear error message
 *  4. Multiple connections created per request → global cache prevents this
 */

let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

/**
 * Validates that the MongoDB URI is an Atlas SRV URL and includes a database name.
 * Returns a diagnostic string if something looks wrong, null if OK.
 */
function diagnoseUri(uri) {
  if (!uri) return "MONGODB_URI is empty or undefined in .env.local";

  if (!uri.startsWith("mongodb+srv://") && !uri.startsWith("mongodb://")) {
    return `MONGODB_URI does not start with mongodb+srv:// or mongodb:// — got: ${uri.slice(0, 20)}...`;
  }

  // Check database name: the path after the host must be non-empty (e.g. /mayur_poshak)
  try {
    // URI format: mongodb+srv://user:pass@host/dbname?options
    const withoutProto = uri.replace(/^mongodb(\+srv)?:\/\//, "");
    // Strip user:pass@
    const afterAt = withoutProto.includes("@")
      ? withoutProto.split("@").slice(1).join("@")
      : withoutProto;
    // The path after the host
    const slashIdx = afterAt.indexOf("/");
    if (slashIdx === -1) {
      return "MONGODB_URI is missing the database name. Add /your_database_name after the hostname.";
    }
    const dbPart = afterAt.slice(slashIdx + 1).split("?")[0];
    if (!dbPart || dbPart.trim() === "") {
      return "MONGODB_URI has a trailing slash but no database name. Add a database name, e.g. .../mayur_poshak";
    }
  } catch {
    // If parsing fails, let Mongoose handle it
  }

  return null; // OK
}

export async function connectDB() {
  const uri = process.env.MONGODB_URI;

  // 1. Validate env variable exists
  if (!uri) {
    throw new Error(
      "[MongoDB] MONGODB_URI is not defined. Add it to .env.local:\n" +
        "  MONGODB_URI=mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/<dbname>",
    );
  }

  // 2. Warn about URI problems without crashing (Mongoose may still work)
  const diagnosis = diagnoseUri(uri);
  if (diagnosis) {
    console.error("[MongoDB Config Error]", diagnosis);
    throw new Error(`[MongoDB Config Error] ${diagnosis}`);
  }

  // 3. Return cached connection if available (avoids new connections on every request)
  if (cached.conn) {
    return cached.conn;
  }

  // 4. Create connection promise if not already in progress
  if (!cached.promise) {
    const opts = {
      bufferCommands: false,     // Fail fast instead of queuing commands during disconnect
      maxPoolSize: 10,           // Max concurrent connections in the pool
      serverSelectionTimeoutMS: 10000, // 10s to find a reachable MongoDB server
      connectTimeoutMS: 10000,   // 10s socket connection timeout
      socketTimeoutMS: 45000,    // 45s operation timeout
    };

    cached.promise = mongoose
      .connect(uri, opts)
      .then((mongooseInstance) => {
        const dbName = mongooseInstance.connection.db?.databaseName ?? "unknown";
        console.log(`[MongoDB] Connected to Atlas — database: "${dbName}"`);
        return mongooseInstance;
      })
      .catch((err) => {
        cached.promise = null; // Allow retry on next request

        // Provide actionable error messages for the most common Atlas issues
        let hint = "";
        if (err.message?.includes("querySrv") || err.message?.includes("ECONNREFUSED")) {
          hint =
            "\n  → DNS SRV lookup failed. Possible causes:" +
            "\n    1. Your IP is not in the MongoDB Atlas Network Access list." +
            "\n       Fix: Atlas Console → Network Access → Add IP Address → Allow your IP or 0.0.0.0/0" +
            "\n    2. Your network or ISP blocks outbound DNS SRV lookups (port 53 or 27017)." +
            "\n    3. The Atlas cluster hostname is incorrect." +
            "\n  → Current URI (host only): " +
            (uri.match(/@([^/]+)/)?.[1] ?? "unknown");
        } else if (err.message?.includes("Authentication failed")) {
          hint =
            "\n  → Authentication failed. Check the username and password in MONGODB_URI.";
        } else if (err.message?.includes("ENOTFOUND")) {
          hint =
            "\n  → Hostname not found. Verify the Atlas cluster hostname in MONGODB_URI.";
        }

        console.error(
          `[MongoDB Error] Failed to connect to MongoDB Atlas:\n  ${err.message}${hint}`,
        );
        throw err;
      });
  }

  // 5. Await the connection promise and cache the result
  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    throw e;
  }

  return cached.conn;
}

export default connectDB;

