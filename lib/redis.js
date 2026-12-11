/**
 * lib/redis.js
 *
 * Minimal zero-dependency Redis client (RESP2) built on Node's built-in `net`
 * module. It exists because no Redis npm client (`ioredis`/`redis`) is
 * available in this project, and the caching layer must keep working even when
 * Redis is unreachable.
 *
 * Design goals:
 *  - No external dependency, works in the Node.js runtime used by route
 *    handlers and server components.
 *  - Lazy, self-healing connection: if Redis is down, every command resolves to
 *    `null` so callers transparently fall back to the database. Connections are
 *    retried after a short cooldown.
 *  - Single shared connection stored on `globalThis` so it survives hot reloads.
 *
 * Supported replies: simple strings (+), errors (-), integers (:), bulk strings
 * ($) and arrays (*). This is everything the cache helpers need.
 */

import net from "node:net";

const DEFAULT_URL = "redis://127.0.0.1:6379";
const RETRY_COOLDOWN_MS = 5000;
const CONNECT_TIMEOUT_MS = 3000;
const CRLF = "\r\n";
const STATE_KEY = "__mayurRedisState__";

function getState() {
  let state = globalThis[STATE_KEY];
  if (!state) {
    state = globalThis[STATE_KEY] = {
      conn: null,
      connecting: null,
      retryAt: 0,
    };
  }
  return state;
}

function parseRedisUrl(rawUrl) {
  const raw = (rawUrl || DEFAULT_URL).trim() || DEFAULT_URL;
  try {
    const url = new URL(raw);
    const dbPath = url.pathname.replace(/^\//, "");
    return {
      host: url.hostname || "127.0.0.1",
      port: Number(url.port) || 6379,
      password: url.password
        ? decodeURIComponent(url.password)
        : url.username
          ? decodeURIComponent(url.username)
          : null,
      db: dbPath ? Number(dbPath) : 0,
    };
  } catch {
    return { host: "127.0.0.1", port: 6379, password: null, db: 0 };
  }
}
  
function encodeCommand(args) {
  let out = `*${args.length}${CRLF}`;
  for (const arg of args) {
    const str = String(arg);
    out += `$${Buffer.byteLength(str)}${CRLF}${str}${CRLF}`;
  }
  return out;
}

/**
 * Parses a single RESP reply starting at `offset`.
 * Returns `{ value, next }` or `null` when the buffer is incomplete.
 */
function parseReply(buffer, offset) {
  if (!buffer || offset >= buffer.length) return null;

  const type = buffer[offset];
  const lineEnd = buffer.indexOf(CRLF, offset + 1);
  if (lineEnd === -1) return null;

  const line = buffer.toString("utf8", offset + 1, lineEnd);
  const next = lineEnd + 2;

  switch (type) {
    case 0x2b: // '+'
      return { value: line, next };
    case 0x2d: // '-'
      return { value: { redisError: line }, next };
    case 0x3a: // ':'
      return { value: Number.parseInt(line, 10), next };
    case 0x24: {
      // '$'
      const length = Number.parseInt(line, 10);
      if (length === -1) return { value: null, next };
      const end = next + length;
      if (buffer.length < end + 2) return null;
      return { value: buffer.toString("utf8", next, end), next: end + 2 };
    }
    case 0x2a: {
      // '*'
      const count = Number.parseInt(line, 10);
      if (count === -1) return { value: null, next };
      const items = [];
      let cursor = next;
      for (let i = 0; i < count; i += 1) {
        const parsed = parseReply(buffer, cursor);
        if (!parsed) return null;
        items.push(parsed.value);
        cursor = parsed.next;
      }
      return { value: items, next: cursor };
    }
    default:
      return { value: null, next };
  }
}

function drain(conn) {
  while (conn.pending.length > 0) {
    const parsed = parseReply(conn.buffer, 0);
    if (!parsed) break;

    conn.buffer = conn.buffer.subarray(parsed.next);
    const entry = conn.pending.shift();
    const { value } = parsed;

    if (value && typeof value === "object" && value.redisError) {
      entry.reject(new Error(`Redis error: ${value.redisError}`));
    } else {
      entry.resolve(value);
    }
  }
}

function rejectPending(conn, error) {
  while (conn.pending.length > 0) {
    conn.pending.shift().reject(error);
  }
}

function sendCommand(conn, args) {
  return new Promise((resolve, reject) => {
    if (!conn.socket || conn.socket.destroyed) {
      reject(new Error("Redis socket is not writable"));
      return;
    }
    conn.pending.push({ resolve, reject });
    conn.socket.write(encodeCommand(args));
  });
}

function openConnection() {
  const { host, port, password, db } = parseRedisUrl(process.env.REDIS_URL);

  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    const conn = { socket, pending: [], buffer: Buffer.alloc(0), ready: false };
    let settled = false;

    const fail = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      rejectPending(conn, error);
      try {
        socket.destroy();
      } catch {
        /* ignore */
      }
      reject(error);
    };

    const timer = setTimeout(
      () => fail(new Error("Redis connection timed out")),
      CONNECT_TIMEOUT_MS,
    );
    if (typeof timer.unref === "function") timer.unref();

    socket.setNoDelay(true);
    socket.on("data", (chunk) => {
      conn.buffer = Buffer.concat([conn.buffer, chunk]);
      drain(conn);
    });
    socket.on("error", (error) => {
      if (!conn.ready) {
        fail(error);
        return;
      }
      rejectPending(conn, error);
    });
    socket.on("close", () => {
      const state = getState();
      if (state.conn === conn) state.conn = null;
      conn.ready = false;
      rejectPending(conn, new Error("Redis connection closed"));
    });
    socket.once("connect", () => {
      const handshake = async () => {
        try {
          if (password) await sendCommand(conn, ["AUTH", password]);
          if (db) await sendCommand(conn, ["SELECT", String(db)]);
        } catch (error) {
          fail(error);
          return;
        }
        clearTimeout(timer);
        conn.ready = true;
        settled = true;
        resolve(conn);
      };
      handshake();
    });
  });
}

async function getConnection() {
  const state = getState();
  if (state.conn && state.conn.ready) return state.conn;
  if (state.connecting) return state.connecting;
  if (Date.now() < state.retryAt) return null;

  const promise = openConnection()
    .then((conn) => {
      state.conn = conn;
      state.connecting = null;
      state.retryAt = 0;
      return conn;
    })
    .catch(() => {
      state.connecting = null;
      state.retryAt = Date.now() + RETRY_COOLDOWN_MS;
      return null;
    });

  state.connecting = promise;
  return promise;
}

/**
 * Sends a Redis command. Resolves to the reply, or `null` when Redis is
 * unavailable so callers can degrade gracefully.
 */
export async function redisCommand(...args) {
  const conn = await getConnection();
  if (!conn) return null;
  try {
    return await sendCommand(conn, args);
  } catch {
    return null;
  }
}

export async function isRedisReady() {
  const conn = await getConnection().catch(() => null);
  return Boolean(conn && conn.ready);
}
