"use strict";

/**
 * In-process Idempotency-Key store for local/demo use.
 * Production should persist keys in DynamoDB (conditional Put) with TTL.
 */
const store = new Map();

function fingerprint(payload) {
  return JSON.stringify(payload);
}

function get(key) {
  return store.get(key) || null;
}

function put(key, bodyFingerprint, response) {
  store.set(key, { bodyFingerprint, response });
}

function assertCompatible(key, payload) {
  const existing = get(key);
  if (!existing) return null;
  if (existing.bodyFingerprint !== fingerprint(payload)) {
    const err = new Error("Idempotency-Key reused with a different payload");
    err.name = "AppError";
    err.statusCode = 409;
    err.error = "CONFLICT";
    return err;
  }
  return existing.response;
}

module.exports = {
  fingerprint,
  get,
  put,
  assertCompatible,
};
