import { loadSnapshot, type SetupSpec } from "@/lib/git/engine";

const MAX_FILES = 180;
const MAX_FILE_BYTES = 80_000;
const MAX_TOTAL_BYTES = 1_500_000;
const SKIP = /(^|\/)(node_modules|dist|\.git|vendor\/bundle)(\/|$)|(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|cargo\.lock)$/i;
const BINARY = /\.(png|jpe?g|gif|webp|ico|pdf|zip|gz|tgz|woff2?|ttf|eot|mp4|mp3|wasm|bin|exe|dll|so|dylib|jar|class)$/i;
const PREFER = /\.(md|txt|json|ts|tsx|js|jsx|mjs|cjs|py|go|rs|java|kt|css|scss|html|yml|yaml|toml|sql|sh|rb|php|c|h|cpp|cs|xml|svg|env\.example)$/i;

export interface ImportedRepo {
  id: string;
  title: string;
  detail: string;
  setup: SetupSpec;
  fullName: string;
  branch: string;
  private: boolean;
  fileCount: number;
  skipped: number;
}

export function parseGitHubRepo(input: string): { owner: string; repo: string; token: string | null } | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  let token: string | null = null;
  let text = trimmed.replace(/\.git$/i, "").replace(/\/+$/, "");
  const embedded = text.match(/^https?:\/\/([^/@\s]+):([^@\s]+)@github\.com\/([^/\s]+)\/([^/\s#?]+)/i);
  if (embedded) {
    token = embedded[2];
    text = `${embedded[3]}/${embedded[4]}`;
  }
  const url = text.match(/github\.com[:/]([^/\s]+)\/([^/\s#?]+)/i);
  const short = text.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  const owner = url?.[1] ?? short?.[1];
  const repo = url?.[2] ?? short?.[2];
  if (!owner || !repo || owner === "." || repo === "." || repo === "..") return null;
  return { owner, repo, token };
}

export async function importGitHubRepo(
  input: string,
  branchInput: string,
  token: string | null,
  onProgress: (message: string) => void,
): Promise<ImportedRepo> {
  const parsed = parseGitHubRepo(input);
  if (!parsed) throw new Error("Use a GitHub URL or owner/repo, for example github.com/your-name/your-app.");
  const auth = (token || parsed.token || "").trim();
  onProgress("Asking GitHub about the repository…");
  const meta = await ghJson<{ default_branch: string; private: boolean; full_name: string }>(
    `/repos/${parsed.owner}/${parsed.repo}`,
    auth,
  );
  const branch = branchInput.trim() || meta.default_branch || "main";
  if (!/^[A-Za-z0-9._\-/]+$/.test(branch) || branch.includes("..")) {
    throw new Error("That branch name is not one this lab can check out.");
  }
  onProgress(`Reading ${meta.full_name} on ${branch}…`);
  let tree: { truncated?: boolean; tree?: { path: string; type: string; sha: string; size?: number }[] };
  try {
    tree = await ghJson(`/repos/${parsed.owner}/${parsed.repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`, auth);
  } catch (error) {
    if (error instanceof GitHubError && (error.status === 404 || error.status === 409)) {
      return emptyImport(parsed.owner, parsed.repo, branch, meta.private);
    }
    throw error;
  }
  const blobs = (tree.tree ?? []).filter((item) => item.type === "blob" && item.path && !SKIP.test(item.path) && !BINARY.test(item.path));
  const ranked = [...blobs].sort((a, b) => rank(a) - rank(b));
  const chosen: typeof ranked = [];
  let total = 0;
  let skipped = blobs.length;
  for (const item of ranked) {
    const size = item.size ?? 0;
    if (size > MAX_FILE_BYTES) continue;
    if (chosen.length >= MAX_FILES || total + size > MAX_TOTAL_BYTES) continue;
    chosen.push(item);
    total += size;
    skipped -= 1;
  }
  skipped += Math.max(0, (tree.tree ?? []).filter((item) => item.type === "blob").length - blobs.length);
  const files: Record<string, string> = {};
  let done = 0;
  await mapPool(chosen, 6, async (item) => {
    const text = await ghText(`/repos/${parsed.owner}/${parsed.repo}/git/blobs/${item.sha}`, auth);
    done += 1;
    if (done % 8 === 0 || done === chosen.length) onProgress(`Reading files ${done} of ${chosen.length}…`);
    if (!text.includes("\0")) files[item.path] = text;
  });
  const skippedEmpty = chosen.length - Object.keys(files).length;
  onProgress("Building a local copy…");
  const message = `Import ${meta.full_name} at ${branch}`;
  const setup: SetupSpec = { commands: [], files, branch, message };
  loadSnapshot(files, message, branch);
  const fileCount = Object.keys(files).length;
  const leftOut = skipped + skippedEmpty + (tree.truncated ? 1 : 0);
  const detail = [
    `Local copy of ${meta.full_name} on ${branch}.`,
    `${fileCount} file${fileCount === 1 ? "" : "s"} loaded.`,
    leftOut > 0 ? "Large, binary, and generated files were left out." : "",
    "You can branch, commit, merge, and reset here. Nothing is pushed back to GitHub.",
  ]
    .filter(Boolean)
    .join(" ");
  return {
    id: `mine-${parsed.owner}-${parsed.repo}-${branch}`,
    title: meta.full_name,
    detail,
    setup,
    fullName: meta.full_name,
    branch,
    private: meta.private,
    fileCount,
    skipped: leftOut,
  };
}

function emptyImport(owner: string, repo: string, branch: string, isPrivate: boolean): ImportedRepo {
  return {
    id: `mine-${owner}-${repo}-empty`,
    title: `${owner}/${repo}`,
    detail: `${owner}/${repo} has no commits on ${branch} yet. This is a new local repository. Nothing is pushed to GitHub.`,
    setup: { commands: ["git init"] },
    fullName: `${owner}/${repo}`,
    branch,
    private: isPrivate,
    fileCount: 0,
    skipped: 0,
  };
}

function rank(item: { path: string; size?: number }) {
  const preferred = PREFER.test(item.path) ? 0 : 1;
  return preferred * 1_000_000 + (item.size ?? 0);
}

async function mapPool<T>(items: T[], limit: number, fn: (item: T) => Promise<void>) {
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      await fn(items[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
}

class GitHubError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function explainGitHubError(error: unknown, hadToken: boolean) {
  if (!(error instanceof GitHubError)) {
    return error instanceof Error ? error.message : "Could not reach GitHub.";
  }
  if (error.status === 401) return "GitHub rejected that token. Create a new read-only token and try again.";
  if (error.status === 403) return error.message;
  if (error.status === 404) {
    return hadToken
      ? "GitHub still cannot see that repository. Check the name, and that the token can read it."
      : "GitHub hid this repository. If it is private, add a personal access token. If it is public, check the URL.";
  }
  return error.message;
}

export function needsToken(error: unknown) {
  return error instanceof GitHubError && !error.message.includes("rate limit") && (error.status === 404 || error.status === 401 || error.status === 403);
}

async function ghJson<T>(path: string, token: string): Promise<T> {
  const response = await gh(path, token, "application/vnd.github+json");
  return (await response.json()) as T;
}

async function ghText(path: string, token: string) {
  const response = await gh(path, token, "application/vnd.github.raw");
  return response.text();
}

async function gh(path: string, token: string, accept: string) {
  const headers: Record<string, string> = { Accept: accept, "X-GitHub-Api-Version": "2022-11-28" };
  if (token) headers.Authorization = `Bearer ${token}`;
  let response: Response;
  try {
    response = await fetch(`https://api.github.com${path}`, { headers });
  } catch {
    throw new Error("Could not reach GitHub from this browser.");
  }
  if (response.ok) return response;
  const remaining = response.headers.get("x-ratelimit-remaining");
  if (response.status === 403 && remaining === "0") {
    throw new GitHubError(403, "GitHub rate limit reached. Add a token, or wait an hour and try again.");
  }
  if (response.status === 401) throw new GitHubError(401, "bad token");
  if (response.status === 404 || response.status === 409) throw new GitHubError(response.status, "not found");
  throw new GitHubError(response.status, `GitHub returned ${response.status}.`);
}
