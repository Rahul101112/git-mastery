import { authorizeApiKey, type ExpiryDecision } from "@/lib/practice/api-key-expiry";

const CONFIGURED_EXPIRES_AT = "2027-09-29T00:00:00.000Z";

export function readStoredExpiresAt(): string | null {
  const configured = process.env.XAI_API_KEY_EXPIRES_AT?.trim();
  if (configured) return configured;
  return CONFIGURED_EXPIRES_AT;
}

export function authorizeStoredApiKey(key: string | null, clientExpiresAt?: unknown, now = new Date()): ExpiryDecision {
  return authorizeApiKey({
    key,
    expiresAt: readStoredExpiresAt(),
    now,
    clientExpiresAt,
  });
}

export async function rejectIfExpired(decision: ExpiryDecision) {
  if (decision.ok) return;
  try {
    const { setResponseStatus } = await import("@tanstack/react-start/server");
    setResponseStatus(decision.status);
  } catch {
    // The check still fails closed when this runs outside a request.
  }
}
