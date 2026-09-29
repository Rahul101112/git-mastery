import type { ExpiryDecision } from "@/lib/practice/api-key-expiry";

export type PracticeKeyStatus =
  | { configured: false }
  | { configured: true; masked: string; expiresAt: string | null; valid: boolean; error?: string };

export type PracticeKeyReveal = { configured: false } | { configured: true; key: string };

export function readPracticeApiKey(): string | null {
  const value = process.env.XAI_API_KEY?.trim();
  return value ? value : null;
}

export function maskPracticeApiKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length < 12) return "•".repeat(16);
  const prefix = trimmed.startsWith("sk-") ? "sk-" : trimmed.startsWith("xai-") ? "xai-" : "";
  return `${prefix}${"•".repeat(16)}${trimmed.slice(-4)}`;
}

export function practiceKeyStatus(key: string | null): PracticeKeyStatus {
  if (!key) return { configured: false };
  return { configured: true, masked: maskPracticeApiKey(key), expiresAt: null, valid: false };
}

export function describePracticeKey(key: string | null, decision: ExpiryDecision): PracticeKeyStatus {
  if (!key?.trim()) return { configured: false };
  if (!decision.ok) {
    return {
      configured: true,
      masked: maskPracticeApiKey(key),
      expiresAt: decision.expiresAt,
      valid: false,
      error: decision.error,
    };
  }
  return { configured: true, masked: maskPracticeApiKey(key), expiresAt: decision.expiresAt, valid: true };
}

export function revealConfiguredKey(confirm: boolean, key: string | null): PracticeKeyReveal {
  if (confirm !== true) throw new Error("Confirmation required.");
  if (!key) return { configured: false };
  return { configured: true, key };
}
