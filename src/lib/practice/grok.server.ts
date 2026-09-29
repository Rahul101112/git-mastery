import { isBandId, scenariosForBand, topicById, type BandId } from "@/lib/practice/bands";
import { buildPrompt } from "@/lib/practice/prompt";
import type { GenerateRequest, GenerateResult, GeneratedTask } from "@/lib/practice/types";
import { validateBatch } from "@/lib/practice/validate";

if (typeof window !== "undefined") {
  throw new Error("Practice generation runs on the server.");
}

const CHUNK_MAX = 4;
const CACHE_MS = 20 * 60 * 1000;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_CALLS = 48;

interface CacheEntry {
  at: number;
  tasks: GeneratedTask[];
  note?: string;
}

const cache = new Map<string, CacheEntry>();
const calls: number[] = [];
let jsonMode: boolean | null = null;
let inflight = new Map<string, Promise<GenerateResult>>();

export async function runGeneration(input: GenerateRequest): Promise<GenerateResult> {
  const clientExpiresAt =
    input && typeof input === "object" && "expiresAt" in input ? (input as { expiresAt?: unknown }).expiresAt : undefined;
  const parsed = sanitize(input);
  if (typeof parsed === "string") return { ok: false, error: parsed };

  const apiKey = process.env.XAI_API_KEY?.trim();
  if (!apiKey) {
    return { ok: false, error: "New scenarios are not available in this environment yet. The built-in set still works." };
  }
  const { readAttestation } = await import("./api-key-attestation.server");
  const { activateKey, CONFIG_INCOMPLETE } = await import("./xai-key-policy");
  const { loadProviderFacts } = await import("./xai-key-policy.server");
  const stored = readAttestation(apiKey);
  const facts = await loadProviderFacts(apiKey);
  const decision = activateKey(facts, stored ? { neverExpires: true, noUsageLimit: true } : null, {
    neverExpires: typeof clientExpiresAt === "boolean" ? clientExpiresAt : false,
    noUsageLimit: input && typeof input === "object" && "unlimited" in input ? Boolean((input as { unlimited?: unknown }).unlimited) : false,
  });
  if (!decision.active) {
    try {
      const { setResponseStatus } = await import("@tanstack/react-start/server");
      setResponseStatus(401);
    } catch {
      // Still reject the key when this runs outside a request.
    }
    return { ok: false, error: decision.error ?? CONFIG_INCOMPLETE };
  }

  const key = `${parsed.level}|${parsed.difficulty}|${parsed.topic}|${parsed.count}|${parsed.seed}`;
  if (!parsed.regenerate) {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) {
      return { ok: true, tasks: hit.tasks, cached: true, note: hit.note };
    }
    const pending = inflight.get(key);
    if (pending) return pending;
  }

  const job = produce(parsed, key).finally(() => {
    if (!parsed.regenerate) inflight.delete(key);
  });
  if (!parsed.regenerate) inflight.set(key, job);
  return job;
}

async function produce(
  parsed: { level: BandId; difficulty: number; topic: string; count: number; regenerate: boolean; avoidTitles: string[]; seed: string },
  key: string,
): Promise<GenerateResult> {
  const apiKey = process.env.XAI_API_KEY?.trim() ?? "";
  if (!allowCall()) {
    return { ok: false, error: "The lab is pausing new generations for a few minutes so it does not burn through the model quota. The built-in scenarios are still here." };
  }

  const builtIn = scenariosForBand(parsed.level).map((scenario) => scenario.title.replace(/^\d+\.\s*/, ""));
  const avoidTitles = unique([...builtIn, ...parsed.avoidTitles]).slice(0, 48);
  const first = await draft(apiKey, { ...parsed, avoidTitles });
  if (!first.ok) return first;
  let best = first.tasks;
  let errors = first.errors;
  if (best.length < parsed.count) {
    const second = await draft(apiKey, {
      ...parsed,
      avoidTitles: unique([...avoidTitles, ...best.map((task) => task.title)]),
      repair: first.errors.join("\n"),
    });
    if (second.ok && second.tasks.length > best.length) {
      best = second.tasks;
      errors = second.errors;
    } else if (second.ok) {
      errors = second.errors;
    }
  }
  if (best.length === 0) {
    const simpler = await draft(apiKey, {
      ...parsed,
      count: Math.min(2, parsed.count),
      difficulty: Math.min(parsed.difficulty, 5),
      avoidTitles,
      repair: `Both previous drafts were rejected. Return ${Math.min(2, parsed.count)} new scenarios that are short enough to pass.\n${errors.slice(0, 4).join("\n")}\nRules: exactly 2 goals. Setup under 12 commands in one repository. No cd, no shell, no submodules, no hooks. Use only cherry-pick, reflog, or bisect. answer.commands is 1 to 4 git commands and must make both goals true. The first goal is false before those commands. Message text is under 40 characters and appears in the answer.`,
    });
    if (simpler.ok && simpler.tasks.length > 0) {
      best = simpler.tasks;
      errors = simpler.errors;
    } else if (simpler.ok) {
      errors = simpler.errors;
    }
  }
  if (best.length === 0) {
    console.error("practice generation rejected", errors.slice(0, 8));
    const detail = errors[0] ? ` ${errors[0]}` : "";
    return {
      ok: false,
      error: `Those scenarios did not survive a repository check.${detail} Try fewer tasks, a lower difficulty, or a topic this level can finish with ordinary Git commands.`,
    };
  }
  const clipped = best.slice(0, parsed.count);
  const short = clipped.length < parsed.count ? `Kept ${clipped.length} of ${parsed.count}. The rest did not match a solvable repository.` : undefined;
  cache.set(key, { at: Date.now(), tasks: clipped, note: short });
  return { ok: true, tasks: clipped, cached: false, note: short };
}

async function draft(
  apiKey: string,
  input: {
    level: BandId;
    difficulty: number;
    topic: string;
    count: number;
    regenerate: boolean;
    avoidTitles: string[];
    repair?: string;
  },
): Promise<{ ok: true; tasks: GeneratedTask[]; errors: string[] } | { ok: false; error: string }> {
  const prompt = buildPrompt(input);
  const completion = await complete(apiKey, prompt, input.regenerate ? 0.9 : 0.7, input.count);
  if (!completion.ok) return { ok: false, error: completion.error };
  let payload: unknown;
  try {
    payload = extractJson(completion.text);
  } catch {
    return { ok: true, tasks: [], errors: ["The model did not return JSON."] };
  }
  const validated = validateBatch(payload, {
    level: input.level,
    difficulty: input.difficulty,
    topic: input.topic,
    count: input.count,
    avoidTitles: input.avoidTitles,
  });
  return { ok: true, tasks: validated.tasks, errors: validated.errors };
}

async function complete(
  apiKey: string,
  prompt: string,
  temperature: number,
  count: number,
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const useJson = jsonMode !== false;
  const first = await postChat(apiKey, prompt, temperature, count, useJson);
  if ("kind" in first && first.kind === "json-unsupported") {
    jsonMode = false;
    const second = await postChat(apiKey, prompt, temperature, count, false);
    return asText(second);
  }
  if ("kind" in first && first.kind === "ok") {
    if (useJson) jsonMode = true;
    return { ok: true as const, text: first.text };
  }
  return asText(first);
}

function asText(result: Awaited<ReturnType<typeof postChat>>): { ok: true; text: string } | { ok: false; error: string } {
  if ("text" in result && result.ok && typeof result.text === "string") return { ok: true, text: result.text };
  if ("error" in result && typeof result.error === "string") return { ok: false, error: result.error };
  return { ok: false, error: "Scenario generation failed. Nothing else on the page was changed." };
}

async function postChat(apiKey: string, prompt: string, temperature: number, count: number, useJson: boolean) {
  const body: Record<string, unknown> = {
    model: "grok-4.5",
    temperature,
    reasoning_effort: "low",
    max_tokens: Math.min(6400, 700 + count * 900),
    messages: [
      { role: "system", content: "You write Git practice as strict JSON. No markdown fences. No command recipes in the story." },
      { role: "user", content: prompt },
    ],
  };
  if (useJson) body.response_format = { type: "json_object" };
  try {
    const response = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(80_000),
    });
    if (response.status === 400 && useJson) {
      const detail = await response.text();
      if (/response_format|json_object/i.test(detail)) return { kind: "json-unsupported" as const };
      return { ok: false as const, error: "The model rejected that request. Try fewer tasks or another topic." };
    }
    if (response.status === 401 || response.status === 403) {
      return { ok: false as const, error: "New scenarios are not available right now. The built-in set still works." };
    }
    if (response.status === 429) {
      return { ok: false as const, error: "The model is busy. Wait a minute, then regenerate." };
    }
    if (!response.ok) {
      return { ok: false as const, error: "Scenario generation failed. Nothing else on the page was changed." };
    }
    const payload = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const text = payload.choices?.[0]?.message?.content ?? "";
    if (!text.trim()) return { ok: false as const, error: "The model returned an empty scenario set. Try again." };
    return { ok: true as const, kind: "ok" as const, text };
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    return {
      ok: false as const,
      error: timedOut ? "That took too long. Generate fewer tasks and try again." : "The lab could not reach the model. Check your connection and try again.",
    };
  }
}

function sanitize(input: GenerateRequest) {
  if (!input || typeof input !== "object") return "Choose a level, a difficulty, and how many tasks you want.";
  if (!isBandId(input.level)) return "Pick Beginner, Intermediate, Advanced, or Expert.";
  const difficulty = Number(input.difficulty);
  if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > 10) return "Difficulty must be between 1 and 10.";
  const count = Number(input.count);
  if (!Number.isInteger(count) || count < 1 || count > CHUNK_MAX) return "Each check builds up to 4 scenarios. Ask again for the next batch.";
  const topic = topicById(typeof input.topic === "string" ? input.topic : "all").id;
  const seed = typeof input.seed === "string" ? input.seed.replace(/\s+/g, "").slice(0, 48) : "";
  const avoidTitles = Array.isArray(input.avoid)
    ? input.avoid
        .map((item) => (typeof item?.title === "string" ? item.title.replace(/\s+/g, " ").trim() : ""))
        .filter((title) => title.length >= 8 && title.length <= 120)
        .slice(0, 40)
    : [];
  return { level: input.level, difficulty, topic, count, regenerate: Boolean(input.regenerate), avoidTitles, seed };
}

function allowCall() {
  const now = Date.now();
  while (calls.length && now - calls[0] > WINDOW_MS) calls.shift();
  if (calls.length >= MAX_CALLS) return false;
  calls.push(now);
  return true;
}

function extractJson(text: string) {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced ? fenced[1] : trimmed;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(raw.slice(start, end + 1)) as unknown;
    throw new Error("not json");
  }
}

function unique(values: string[]) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(value);
  }
  return out;
}
