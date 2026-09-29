import { factsFromProvider, matchManagementKey, type KeyFacts, type ManagementKey } from "@/lib/practice/xai-key-policy";

const CACHE_MS = 30_000;
let cache: { at: number; fingerprint: string; facts: KeyFacts } | null = null;

export async function loadProviderFacts(secret: string): Promise<KeyFacts> {
  const { createHash } = await import("node:crypto");
  const fingerprint = createHash("sha256").update(secret).digest("hex");
  if (cache && cache.fingerprint === fingerprint && Date.now() - cache.at < CACHE_MS) return cache.facts;
  const inference = await readJson("https://api.x.ai/v1/api-key", secret);
  const management = await readManagementKey(secret);
  const facts = factsFromProvider({ inferenceStatus: inference.status, inferenceBody: inference.body, management });
  cache = { at: Date.now(), fingerprint, facts };
  return facts;
}

async function readManagementKey(secret: string): Promise<ManagementKey | null> {
  const managementKey = process.env.XAI_MANAGEMENT_API_KEY?.trim();
  const teamId = process.env.XAI_TEAM_ID?.trim();
  if (!managementKey || !teamId) return null;
  const listed = await readJson(`https://management-api.x.ai/auth/teams/${encodeURIComponent(teamId)}/api-keys?pageSize=100`, managementKey);
  if (listed.status !== 200 || !listed.body || typeof listed.body !== "object") return null;
  const body = listed.body as { apiKeys?: ManagementKey[]; api_keys?: ManagementKey[] };
  return matchManagementKey(secret, body.apiKeys ?? body.api_keys ?? []);
}

async function readJson(url: string, token: string): Promise<{ status: number | null; body: unknown }> {
  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8_000),
    });
    const body = await response.json().catch(() => null);
    return { status: response.status, body };
  } catch {
    return { status: null, body: null };
  }
}
