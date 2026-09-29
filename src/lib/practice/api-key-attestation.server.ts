import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export type StoredAttestation = {
  fingerprint: string;
  ownerId: string;
  neverExpires: true;
  noUsageLimit: true;
  validatedAt: string;
};

const memory = globalThis as typeof globalThis & { __apiKeyAttestation?: StoredAttestation };
const filePath = join(process.cwd(), "data", "api-key-attestation.json");

export function keyFingerprint(secret: string) {
  return createHash("sha256").update(secret).digest("hex");
}

export function readAttestation(secret: string): StoredAttestation | null {
  const stored = memory.__apiKeyAttestation ?? readFile();
  if (!stored) return null;
  if (stored.fingerprint !== keyFingerprint(secret)) return null;
  if (stored.neverExpires !== true || stored.noUsageLimit !== true) return null;
  return stored;
}

export function saveAttestation(secret: string, ownerId: string): StoredAttestation {
  const stored: StoredAttestation = {
    fingerprint: keyFingerprint(secret),
    ownerId,
    neverExpires: true,
    noUsageLimit: true,
    validatedAt: new Date().toISOString(),
  };
  memory.__apiKeyAttestation = stored;
  try {
    mkdirSync(join(process.cwd(), "data"), { recursive: true });
    writeFileSync(filePath, JSON.stringify(stored), "utf8");
  } catch {
    // The in-memory record still applies for this process.
  }
  return stored;
}

function readFile(): StoredAttestation | null {
  try {
    const parsed = JSON.parse(readFileSync(filePath, "utf8")) as StoredAttestation;
    if (!parsed || parsed.neverExpires !== true || parsed.noUsageLimit !== true || !parsed.fingerprint || !parsed.ownerId) return null;
    memory.__apiKeyAttestation = parsed;
    return parsed;
  } catch {
    return null;
  }
}
