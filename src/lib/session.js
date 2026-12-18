
import crypto from "node:crypto";
import { getMongoDb } from "@/db";

// Read timeout configuration
function configuredSeconds(name, fallback) {
  const value = Number(process.env[name]);

  return Number.isSafeInteger(value) && value > 0
    ? value
    : fallback;
}

// Maximum session duration
export function sessionMaxAge(role) {
  if (role === "ADMIN") {
    return configuredSeconds(
      "ADMIN_SESSION_MAX_AGE_SECONDS", 14400
    );
  }

  if (role === "MERCHANT") {
    return configuredSeconds(
      "MERCHANT_SESSION_MAX_AGE_SECONDS", 28800
    );
  }

  return configuredSeconds(
    "SESSION_MAX_AGE_SECONDS", 86400
  );
}

// Maximum inactivity duration
export function idleTimeout(role) {
  if (role === "ADMIN") {
    return configuredSeconds(
      "ADMIN_IDLE_TIMEOUT_SECONDS", 900
    );
  }

  if (role === "MERCHANT") {
    return configuredSeconds(
      "MERCHANT_IDLE_TIMEOUT_SECONDS", 1200
    );
  }

  return configuredSeconds(
    "SESSION_IDLE_TIMEOUT_SECONDS", 1800
  );
}

// Access MongoDB sessions collection
async function sessionCollection() {
  const db = await getMongoDb();
  return db.collection("sessions");
}

// Hash session identifier
export function hashSessionId(sessionId) {
  return crypto
    .createHash("sha256")
    .update(sessionId)
    .digest("hex");
}

// Create a new session
export async function createSession(req, session) {
  const sessionId = crypto.randomBytes(32).toString("hex");
  const now = new Date();

  const expiresAt = new Date(
    now.getTime() + sessionMaxAge(session.role) * 1000
  );

  const collection = await sessionCollection();

  await collection.insertOne({
    sessionIdHash: hashSessionId(sessionId),
    userId: session.uid,
    role: session.role,
    sessionVersion: Number(session.sessionVersion || 0),
    userAgent: req.headers.get("user-agent") || "Unknown",
    createdAt: now,
    lastActivity: now,
    expiresAt,
    revokedAt: null,
  });

  return sessionId;
}

// Build filter for a valid session
function activeSessionFilter(payload, now) {
  return {
    sessionIdHash: hashSessionId(payload.sid),
    userId: payload.uid,
    role: payload.role,
    sessionVersion: Number(payload.sv || 0),
    revokedAt: null,
    expiresAt: { $gt: now },
    lastActivity: {
      $gt: new Date(
        now.getTime() - idleTimeout(payload.role) * 1000
      ),
    },
  };
}

// Validate an existing session
export async function validateSession(payload) {
  if (
    typeof payload?.sid !== "string" ||
    !/^[a-f0-9]{64}$/.test(payload.sid)
  ) {
    return null;
  }

  const collection = await sessionCollection();

  return collection.findOne(
    activeSessionFilter(payload, new Date())
  );
}

// Update activity without reviving expired sessions
export async function updateActivity(payload) {
  if (
    typeof payload?.sid !== "string" ||
    !/^[a-f0-9]{64}$/.test(payload.sid)
  ) {
    return false;
  }

  const collection = await sessionCollection();
  const now = new Date();

  const result = await collection.updateOne(
    activeSessionFilter(payload, now),
    { $max: { lastActivity: now } }
  );

  return result.matchedCount === 1;
}

// Revoke an individual session
export async function revokeSession(payload) {
  if (
    typeof payload?.sid !== "string" ||
    !/^[a-f0-9]{64}$/.test(payload.sid)
  ) {
    return false;
  }

  const collection = await sessionCollection();

  const result = await collection.updateOne(
    {
      sessionIdHash: hashSessionId(payload.sid),
      userId: payload.uid,
      role: payload.role,
      revokedAt: null,
    },
    {
      $set: { revokedAt: new Date() },
    }
  );

  return result.modifiedCount === 1;
}

// Revoke all sessions of an account
export async function revokeAllSessions(userId, role) {
  const collection = await sessionCollection();

  return collection.updateMany(
    {
      userId,
      role,
      revokedAt: null,
    },
    {
      $set: { revokedAt: new Date() },
    }
  );
}
