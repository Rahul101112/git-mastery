import assert from "node:assert/strict";
import { maskPracticeApiKey, practiceKeyStatus, revealConfiguredKey } from "./api-key.server.ts";

const sample = "sk-example-secret-value-7X92";
const masked = maskPracticeApiKey(sample);
assert.equal(masked, "sk-••••••••••••••••7X92");
assert.equal(masked.includes("example"), false);
assert.equal(maskPracticeApiKey("xai-example-secret-99aa"), "xai-••••••••••••••••99aa");
assert.equal(maskPracticeApiKey("short"), "••••••••••••••••");

const status = practiceKeyStatus(sample);
assert.equal(status.configured, true);
assert.equal("key" in status, false);
assert.equal(JSON.stringify(status).includes("example-secret"), false);
assert.deepEqual(practiceKeyStatus(null), { configured: false });
assert.deepEqual(practiceKeyStatus(""), { configured: false });

assert.throws(() => revealConfiguredKey(false, sample), /Confirmation required/);
assert.deepEqual(revealConfiguredKey(true, null), { configured: false });
const revealed = revealConfiguredKey(true, sample);
assert.equal(revealed.configured && revealed.key, sample);

console.log("api key mask selftest ok");
