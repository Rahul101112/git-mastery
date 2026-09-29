export const INVALID_KEY = "The API key is invalid or could not be verified.";
export const USAGE_LIMITED = "This API key has a usage or quota limit. Only API keys with no usage limit are allowed.";
export const EXPIRATION_UNKNOWN =
  "The API key’s expiration status could not be verified. Please provide a key that can be verified as never expiring.";
export const USAGE_UNKNOWN =
  "The API key’s usage limit could not be verified. Please provide or configure an API key with no usage limit.";
export const CONFIG_INCOMPLETE =
  "API key configuration is incomplete. A valid, never-expiring API key with no usage limit is required.";
export const NOT_RECOVERABLE =
  "The current API key cannot be displayed because it is stored in a non-reversible format. Please use the existing API-key configuration/reset workflow to replace it.";

const QUOTA_FIELDS = ["monthlyQuota", "monthlyLimit", "dailyLimit", "quota", "creditLimit", "spendingLimit", "tokenQuota", "requestQuota", "usageLimit"] as const;

export type KeyFacts = {
  keyValid: boolean;
  expiration: "never" | "expires" | "unknown";
  expiresAt?: string;
  usage: "unlimited" | "limited" | "unknown";
};

export type Attestation = { neverExpires: boolean; noUsageLimit: boolean };

export type Activation = { active: boolean; error?: string; expiresAt?: string };

export type ManagementKey = {
  redactedApiKey?: string;
  redacted_api_key?: string;
  expireTime?: string | null;
  expire_time?: string | null;
  qps?: number | null;
  qpm?: number | null;
  tpm?: string | null;
  [key: string]: unknown;
};

export function factsFromProvider(input: {
  inferenceStatus: number | null;
  inferenceBody: unknown;
  management: ManagementKey | null;
}): KeyFacts {
  if (input.inferenceStatus !== 200 || !isRecord(input.inferenceBody)) return { keyValid: false, expiration: "unknown", usage: "unknown" };
  const body = input.inferenceBody;
  if (body.api_key_blocked === true || body.api_key_disabled === true || body.team_blocked === true) {
    return { keyValid: false, expiration: "unknown", usage: "unknown" };
  }
  return { keyValid: true, ...expirationOf(input.management), ...usageOf(input.management) };
}

export function activateKey(facts: KeyFacts, attestation: Attestation | null, clientClaim?: Attestation | null): Activation {
  void clientClaim;
  if (!facts.keyValid) return { active: false, error: INVALID_KEY };
  if (facts.expiration === "expires") {
    const when = facts.expiresAt ?? "an unknown date";
    return { active: false, error: `This API key expires on ${when}. Only API keys that never expire are allowed.`, expiresAt: facts.expiresAt };
  }
  if (facts.usage === "limited") return { active: false, error: USAGE_LIMITED };
  const neverOk = facts.expiration === "never" || attestation?.neverExpires === true;
  const usageOk = facts.usage === "unlimited" || attestation?.noUsageLimit === true;
  if (!neverOk && !usageOk) return { active: false, error: CONFIG_INCOMPLETE };
  if (!neverOk) return { active: false, error: EXPIRATION_UNKNOWN };
  if (!usageOk) return { active: false, error: USAGE_UNKNOWN };
  return { active: true };
}

export function authorizeRetrieval(input: { userId: string | null; ownerId: string | null }): { ok: true } | { ok: false; status: 401 | 403 } {
  if (!input.userId) return { ok: false, status: 401 };
  if (input.ownerId && input.ownerId !== input.userId) return { ok: false, status: 403 };
  return { ok: true };
}

export function recoverableKey(mode: "plaintext" | "hash", key: string | null): { configured: false } | { configured: true; recoverable: false } | { configured: true; recoverable: true; key: string } {
  if (!key) return { configured: false };
  if (mode === "hash") return { configured: true, recoverable: false };
  return { configured: true, recoverable: true, key };
}

export function matchManagementKey(secret: string, keys: ManagementKey[]): ManagementKey | null {
  const hits = keys.filter((item) => redactedMatches(secret, item.redactedApiKey ?? item.redacted_api_key ?? ""));
  return hits.length === 1 ? hits[0] : null;
}

function expirationOf(key: ManagementKey | null): Pick<KeyFacts, "expiration" | "expiresAt"> {
  if (!key) return { expiration: "unknown" };
  const raw = key.expireTime ?? key.expire_time;
  if (typeof raw === "string" && raw.trim()) {
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return { expiration: "unknown" };
    return { expiration: "expires", expiresAt: parsed.toISOString() };
  }
  if (raw == null || raw === "") return { expiration: "never" };
  return { expiration: "unknown" };
}

function usageOf(key: ManagementKey | null): Pick<KeyFacts, "usage"> {
  if (!key) return { usage: "unknown" };
  for (const field of QUOTA_FIELDS) {
    const value = key[field];
    if (typeof value === "number" && Number.isFinite(value) && value > 0) return { usage: "limited" };
  }
  return { usage: "unknown" };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function redactedMatches(secret: string, redacted: string) {
  const tail = redacted.split("...").pop()?.trim() ?? "";
  return tail.length >= 4 && secret.endsWith(tail);
}
