import { useState } from "react";
import { explainGitHubError, importGitHubRepo, needsToken, type ImportedRepo } from "@/lib/github-import";

const TOKEN_KEY = "gitquest-github-token";

export function RepoConnect({
  onLoaded,
  onCancel,
}: {
  onLoaded: (repo: ImportedRepo) => void;
  onCancel: () => void;
}) {
  const [url, setUrl] = useState("");
  const [branch, setBranch] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [token, setToken] = useState(() => sessionToken());
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function connect() {
    const secret = isPrivate ? token.trim() : "";
    setError(null);
    setProgress("Connecting…");
    try {
      const imported = await importGitHubRepo(url, branch, secret || null, setProgress);
      if (secret) sessionStorage.setItem(TOKEN_KEY, secret);
      onLoaded(imported);
    } catch (caught) {
      const message = explainGitHubError(caught, Boolean(secret));
      if (!secret && needsToken(caught)) setIsPrivate(true);
      setError(message);
      setProgress(null);
    }
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <p className="text-sm font-medium text-accent">Your repository</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-balance">Practice on a copy of your repo.</h1>
      <p className="mt-2 text-sm text-pretty text-muted">
        Public and private GitHub repositories both work. This loads a local copy so you can experiment. Commits, resets, and merges stay in this browser. They are not pushed to GitHub.
      </p>
      <form
        className="mt-6 space-y-4 rounded-md border border-line bg-panel p-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!progress) void connect();
        }}
      >
        <label className="block text-sm">
          Repository
          <input
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="github.com/your-name/your-app"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            className="mt-1 min-h-11 w-full rounded-md border border-line bg-canvas px-3 text-sm text-ink"
          />
        </label>
        <label className="block text-sm">
          Branch
          <input
            value={branch}
            onChange={(event) => setBranch(event.target.value)}
            placeholder="Default branch"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            className="mt-1 min-h-11 w-full rounded-md border border-line bg-canvas px-3 text-sm text-ink"
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={isPrivate}
            onChange={(event) => setIsPrivate(event.target.checked)}
            className="size-4 accent-accent"
          />
          Private repository
        </label>
        {isPrivate ? (
          <label className="block text-sm">
            Personal access token
            <input
              type="password"
              value={token}
              onChange={(event) => setToken(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder="github_pat_… or ghp_…"
              className="mt-1 min-h-11 w-full rounded-md border border-line bg-canvas px-3 text-sm text-ink"
            />
            <span className="mt-2 block text-xs text-pretty text-faint">
              GitHub does not accept your account password for this. Create a read-only token at{" "}
              <a href="https://github.com/settings/tokens?type=beta" className="text-ink underline decoration-line underline-offset-4" target="_blank" rel="noreferrer">
                GitHub token settings
              </a>
              {" "}with access to this repository only. The token stays in this browser tab and is sent only to GitHub.
            </span>
          </label>
        ) : null}
        {error ? (
          <p className="text-sm text-warn" role="alert">
            {error}
          </p>
        ) : null}
        {progress ? (
          <p className="text-sm text-muted" role="status">
            {progress}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn btn-primary min-h-11" disabled={progress !== null || url.trim().length < 3}>
            {progress ? "Loading…" : "Load repository"}
          </button>
          <button type="button" className="btn btn-ghost min-h-11" onClick={onCancel} disabled={progress !== null}>
            Back to samples
          </button>
          {token ? (
            <button
              type="button"
              className="btn btn-quiet min-h-11"
              onClick={() => {
                sessionStorage.removeItem(TOKEN_KEY);
                setToken("");
              }}
            >
              Forget token
            </button>
          ) : null}
        </div>
      </form>
    </main>
  );
}

function sessionToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY) ?? "";
  } catch {
    return "";
  }
}
