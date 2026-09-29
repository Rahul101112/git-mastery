import assert from "node:assert/strict";
import {
  CONFIG_INCOMPLETE,
  EXPIRATION_UNKNOWN,
  INVALID_KEY,
  USAGE_LIMITED,
  USAGE_UNKNOWN,
  activateKey,
  authorizeRetrieval,
  factsFromProvider,
  recoverableKey,
} from "./xai-key-policy.ts";

const live = {
  api_key_blocked: false,
  api_key_disabled: false,
  team_blocked: false,
  redacted_api_key: "xai-...b14o",
};
const both = { neverExpires: true, noUsageLimit: true };

const unknown = factsFromProvider({ inferenceStatus: 200, inferenceBody: live, management: null });
assert.equal(activateKey(unknown, null, both).active, false);
assert.equal(activateKey(unknown, null).error, CONFIG_INCOMPLETE);
assert.equal(activateKey(unknown, { neverExpires: true, noUsageLimit: false }).error, USAGE_UNKNOWN);
assert.equal(activateKey(unknown, { neverExpires: false, noUsageLimit: true }).error, EXPIRATION_UNKNOWN);
assert.equal(activateKey(unknown, both).active, true);

const expiring = factsFromProvider({
  inferenceStatus: 200,
  inferenceBody: live,
  management: { expireTime: "2027-01-01T00:00:00.000Z", qps: 100, qpm: 1000, tpm: null },
});
assert.equal(expiring.expiration, "expires");
assert.equal(activateKey(expiring, both).active, false);
assert.match(activateKey(expiring, both).error ?? "", /expires on 2027-01-01T00:00:00.000Z/);

const neverNoQuota = factsFromProvider({
  inferenceStatus: 200,
  inferenceBody: live,
  management: { expireTime: null, qps: 100, qpm: 100, tpm: null },
});
assert.equal(neverNoQuota.expiration, "never");
assert.equal(neverNoQuota.usage, "unknown");
assert.equal(activateKey(neverNoQuota, null).error, USAGE_UNKNOWN);
assert.equal(activateKey(neverNoQuota, both).active, true);

const quota = factsFromProvider({
  inferenceStatus: 200,
  inferenceBody: live,
  management: { expireTime: null, monthlyQuota: 10_000 },
});
assert.equal(quota.usage, "limited");
assert.equal(activateKey(quota, both).error, USAGE_LIMITED);

assert.equal(factsFromProvider({ inferenceStatus: 401, inferenceBody: null, management: null }).keyValid, false);
assert.equal(activateKey({ keyValid: false, expiration: "unknown", usage: "unknown" }, both).error, INVALID_KEY);
assert.equal(activateKey({ keyValid: false, expiration: "never", usage: "unlimited" }, both).active, false);

const verified = activateKey({ keyValid: true, expiration: "never", usage: "unlimited" }, null);
assert.equal(verified.active, true);

assert.deepEqual(authorizeRetrieval({ userId: null, ownerId: null }), { ok: false, status: 401 });
assert.deepEqual(authorizeRetrieval({ userId: "other", ownerId: "owner" }), { ok: false, status: 403 });
assert.deepEqual(authorizeRetrieval({ userId: "owner", ownerId: "owner" }), { ok: true });
assert.deepEqual(recoverableKey("plaintext", null), { configured: false });
const hashed = recoverableKey("hash", "secret");
assert.equal(hashed.configured, true);
assert.equal("recoverable" in hashed && hashed.recoverable, false);
assert.equal("key" in hashed, false);

console.log("xai key policy selftest ok");
