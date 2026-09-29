export const API_KEY_EXPIRED = "API key has expired.";
export const API_KEY_EXPIRY_MISSING = "API key expiration is missing.";
export const API_KEY_EXPIRY_INVALID = "API key expiration is invalid.";

export class ApiKeyAuthError extends Error {
  readonly status = 401;
  constructor(message: string) {
    super(message);
    this.name = "ApiKeyAuthError";
  }
}

export type ExpiryDecision =
  | { ok: true; expiresAt: string }
  | { ok: false; status: 401; error: string; expiresAt: string | null };

const ISO_WITH_ZONE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2})$/;
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseExpiresAt(value: unknown): string | null {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const dated = DATE_ONLY.exec(trimmed);
  if (dated) {
    const instant = utcFromParts(dated, ["0", "0", "0", "0"]);
    return instant ? instant.toISOString() : null;
  }

  const match = ISO_WITH_ZONE.exec(trimmed);
  if (!match) return null;
  const wall = utcFromParts(match, [match[4], match[5], match[6] ?? "0", match[7] ?? "0"]);
  if (!wall) return null;
  const zone = match[8];
  if (zone !== "Z") {
    const sign = zone.startsWith("-") ? -1 : 1;
    const [hours, minutes] = zone.slice(1).split(":");
    const offsetMs = sign * ((Number(hours) * 60 + Number(minutes)) * 60_000);
    return new Date(wall.getTime() - offsetMs).toISOString();
  }
  return wall.toISOString();
}

export function authorizeApiKey(input: {
  key: string | null;
  expiresAt: unknown;
  now: Date;
  clientExpiresAt?: unknown;
}): ExpiryDecision {
  if (!input.key?.trim()) return { ok: false, status: 401, error: "API key is missing.", expiresAt: null };
  void input.clientExpiresAt;
  if (input.expiresAt == null || (typeof input.expiresAt === "string" && input.expiresAt.trim() === "")) {
    return { ok: false, status: 401, error: API_KEY_EXPIRY_MISSING, expiresAt: null };
  }
  const expiresAt = parseExpiresAt(input.expiresAt);
  if (!expiresAt) return { ok: false, status: 401, error: API_KEY_EXPIRY_INVALID, expiresAt: null };
  if (input.now.getTime() >= new Date(expiresAt).getTime()) {
    return { ok: false, status: 401, error: API_KEY_EXPIRED, expiresAt };
  }
  return { ok: true, expiresAt };
}

export function requireFutureExpiry(value: unknown, now: Date): ExpiryDecision {
  const decision = authorizeApiKey({ key: "configured", expiresAt: value, now });
  if (!decision.ok && decision.error === API_KEY_EXPIRED) {
    return { ok: false, status: 401, error: "Expiration must be in the future.", expiresAt: decision.expiresAt };
  }
  return decision;
}

export function expiryUnchangedByClient<T>(stored: T, _clientExpiresAt: unknown): T {
  return stored;
}

function utcFromParts(match: RegExpExecArray, time: string[]): Date | null {
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(time[0]);
  const minute = Number(time[1]);
  const second = Number(time[2]);
  const fraction = time[3].padEnd(3, "0");
  const ms = Number(fraction);
  if (month < 1 || month > 12 || hour > 23 || minute > 59 || second > 59) return null;
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second, ms));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    date.getUTCHours() !== hour ||
    date.getUTCMinutes() !== minute ||
    date.getUTCSeconds() !== second
  ) {
    return null;
  }
  return date;
}
