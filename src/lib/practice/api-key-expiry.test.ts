import assert from "node:assert/strict";
import {
  API_KEY_EXPIRED,
  API_KEY_EXPIRY_INVALID,
  API_KEY_EXPIRY_MISSING,
  ApiKeyAuthError,
  authorizeApiKey,
  expiryUnchangedByClient,
  parseExpiresAt,
  requireFutureExpiry,
} from "./api-key-expiry.ts";
import { describePracticeKey } from "./api-key.server.ts";
import { readStoredExpiresAt } from "./api-key-expiry.server.ts";

const key = "sk-example-secret-value-7X92";
const now = new Date("2026-09-29T12:00:00.000Z");

const valid = authorizeApiKey({ key, expiresAt: "2026-09-29T12:00:01.000Z", now });
assert.equal(valid.ok, true);
assert.equal(valid.ok && valid.expiresAt, "2026-09-29T12:00:01.000Z");

const expired = authorizeApiKey({ key, expiresAt: "2026-09-29T11:59:59.000Z", now });
assert.equal(expired.ok, false);
assert.equal(!expired.ok && expired.status, 401);
assert.equal(!expired.ok && expired.error, API_KEY_EXPIRED);

const exact = authorizeApiKey({ key, expiresAt: "2026-09-29T12:00:00.000Z", now });
assert.equal(exact.ok, false);
assert.equal(!exact.ok && exact.error, API_KEY_EXPIRED);

for (const missing of [null, undefined, "", "   "]) {
  const decision = authorizeApiKey({ key, expiresAt: missing, now });
  assert.equal(decision.ok, false, String(missing));
  assert.equal(!decision.ok && decision.error, API_KEY_EXPIRY_MISSING);
}

for (const invalid of ["tomorrow", "2026-02-31T00:00:00Z", "2026-12-31T10:00:00", "09/29/2026"]) {
  const decision = authorizeApiKey({ key, expiresAt: invalid, now });
  assert.equal(decision.ok, false, invalid);
  assert.equal(!decision.ok && decision.error, API_KEY_EXPIRY_INVALID);
}

assert.equal(parseExpiresAt("2026-12-31T23:30:00+05:30"), "2026-12-31T18:00:00.000Z");
assert.equal(parseExpiresAt("2026-12-31T10:00:00-08:00"), "2026-12-31T18:00:00.000Z");
assert.equal(parseExpiresAt("2026-12-31"), "2026-12-31T00:00:00.000Z");
const zoned = authorizeApiKey({ key, expiresAt: "2026-09-29T18:00:00+05:30", now });
assert.equal(zoned.ok, true);
assert.equal(zoned.ok && zoned.expiresAt, "2026-09-29T12:30:00.000Z");

const tampered = authorizeApiKey({
  key,
  expiresAt: "2026-09-29T11:00:00.000Z",
  now,
  clientExpiresAt: "2099-01-01T00:00:00.000Z",
});
assert.equal(tampered.ok, false);
assert.equal(!tampered.ok && tampered.error, API_KEY_EXPIRED);
assert.equal(expiryUnchangedByClient("2026-09-29T11:00:00.000Z", "2099-01-01T00:00:00.000Z"), "2026-09-29T11:00:00.000Z");

const created = requireFutureExpiry("2026-12-31T23:30:00+05:30", now);
assert.equal(created.ok, true);
assert.equal(created.ok && created.expiresAt, "2026-12-31T18:00:00.000Z");
const past = requireFutureExpiry("2020-01-01T00:00:00Z", now);
assert.equal(past.ok, false);
assert.equal(!past.ok && past.error, "Expiration must be in the future.");
assert.equal(requireFutureExpiry(null, now).ok, false);

const described = describePracticeKey(key, tampered);
assert.equal(described.configured, true);
assert.equal(described.configured && described.valid, false);
assert.equal(JSON.stringify(described).includes("example-secret"), false);
assert.equal(new ApiKeyAuthError(API_KEY_EXPIRED).status, 401);

const previous = process.env.XAI_API_KEY_EXPIRES_AT;
process.env.XAI_API_KEY_EXPIRES_AT = "2028-01-01T00:00:00Z";
assert.equal(readStoredExpiresAt(), "2028-01-01T00:00:00Z");
delete process.env.XAI_API_KEY_EXPIRES_AT;
assert.equal(readStoredExpiresAt(), "2027-09-29T00:00:00.000Z");
if (previous !== undefined) process.env.XAI_API_KEY_EXPIRES_AT = previous;

console.log("api key expiry selftest ok");
