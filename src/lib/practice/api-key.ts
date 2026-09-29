import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";

const sameOrigin = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const { assertSameSiteRequest } = await import("@/lib/auth/isolation.server");
  assertSameSiteRequest();
  return next();
});

export const practiceApiKeyStatus = createServerFn({ method: "GET" })
  .middleware([sameOrigin])
  .handler(async () => {
    const { maskPracticeApiKey, readPracticeApiKey } = await import("./api-key.server");
    const { readAttestation } = await import("./api-key-attestation.server");
    const { activateKey, EXPIRATION_UNKNOWN, USAGE_UNKNOWN } = await import("./xai-key-policy");
    const key = readPracticeApiKey();
    if (!key) return { configured: false as const, recoverable: false as const };
    const attestation = readAttestation(key);
    const decision = activateKey(
      { keyValid: true, expiration: "unknown", usage: "unknown" },
      attestation ? { neverExpires: true, noUsageLimit: true } : null,
    );
    return {
      configured: true as const,
      recoverable: true as const,
      masked: maskPracticeApiKey(key),
      active: decision.active,
      error: decision.active ? undefined : attestation ? decision.error : undefined,
      expirationMessage: attestation ? undefined : EXPIRATION_UNKNOWN,
      usageMessage: attestation ? undefined : USAGE_UNKNOWN,
    };
  });

export const revealPracticeApiKey = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { confirm?: boolean }) => {
    if (data?.confirm !== true) throw new Error("Confirmation required.");
    return { confirm: true as const };
  })
  .handler(async ({ context }) => {
    const { readPracticeApiKey, revealConfiguredKey } = await import("./api-key.server");
    const { readAttestation } = await import("./api-key-attestation.server");
    const { authorizeRetrieval, NOT_RECOVERABLE, recoverableKey } = await import("./xai-key-policy");
    const key = readPracticeApiKey();
    const stored = key ? readAttestation(key) : null;
    const allowed = authorizeRetrieval({ userId: context.userId, ownerId: stored?.ownerId ?? null });
    if (!allowed.ok) {
      const { setResponseStatus } = await import("@tanstack/react-start/server");
      setResponseStatus(allowed.status);
      throw new Error(allowed.status === 401 ? "Unauthorized" : "Forbidden");
    }
    const recovered = recoverableKey("plaintext", key);
    if (!recovered.configured) return { configured: false as const };
    if (!recovered.recoverable) return { configured: true as const, recoverable: false as const, error: NOT_RECOVERABLE };
    const revealed = revealConfiguredKey(true, recovered.key);
    if (!revealed.configured) return { configured: false as const };
    return { configured: true as const, recoverable: true as const, key: revealed.key };
  });

export const savePracticeApiKeyPolicy = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: { neverExpires?: boolean; noUsageLimit?: boolean; expiresAt?: unknown; unlimited?: unknown }) => ({
    neverExpires: data?.neverExpires === true,
    noUsageLimit: data?.noUsageLimit === true,
  }))
  .handler(async ({ data, context }) => {
    const { readPracticeApiKey } = await import("./api-key.server");
    const { saveAttestation } = await import("./api-key-attestation.server");
    const { activateKey, CONFIG_INCOMPLETE } = await import("./xai-key-policy");
    const { loadProviderFacts } = await import("./xai-key-policy.server");
    const key = readPracticeApiKey();
    if (!key) return { ok: false as const, error: "No API key is currently configured." };
    if (!data.neverExpires || !data.noUsageLimit) return { ok: false as const, error: CONFIG_INCOMPLETE };
    const facts = await loadProviderFacts(key);
    const decision = activateKey(facts, { neverExpires: true, noUsageLimit: true }, { neverExpires: data.neverExpires, noUsageLimit: data.noUsageLimit });
    if (!decision.active) return { ok: false as const, error: decision.error ?? CONFIG_INCOMPLETE };
    saveAttestation(key, context.userId);
    return { ok: true as const, active: true as const };
  });
