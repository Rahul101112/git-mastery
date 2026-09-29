import { useEffect, useRef, useState } from "react";
import { SignInButtons } from "@/lib/auth/gates";
import { practiceApiKeyStatus, revealPracticeApiKey, savePracticeApiKeyPolicy } from "@/lib/practice/api-key";

const REVEAL_MS = 30_000;

type Status =
  | { configured: false; recoverable?: false }
  | {
      configured: true;
      recoverable?: boolean;
      masked: string;
      active?: boolean;
      error?: string;
      expirationMessage?: string;
      usageMessage?: string;
    }
  | { error: string };

export function ApiKeyReveal() {
  const [status, setStatus] = useState<Status | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [neverExpires, setNeverExpires] = useState(false);
  const [noUsageLimit, setNoUsageLimit] = useState(false);
  const [saving, setSaving] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancel = false;
    practiceApiKeyStatus()
      .then((result) => {
        if (!cancel) setStatus(result);
      })
      .catch((error: unknown) => {
        if (!cancel) setStatus({ error: statusMessage(error) });
      });
    return () => {
      cancel = true;
    };
  }, []);

  useEffect(() => {
    if (!revealed) return undefined;
    const hideAt = Date.now() + REVEAL_MS;
    const timer = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((hideAt - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0) {
        setRevealed(null);
        setCopied(false);
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [revealed]);

  function hide() {
    setRevealed(null);
    setCopied(false);
    setConfirming(false);
  }

  async function reveal() {
    setBusy(true);
    setProblem(null);
    try {
      const result = await revealPracticeApiKey({ data: { confirm: true } });
      if (!("key" in result) || !result.key) {
        if ("recoverable" in result && result.recoverable === false) {
          setProblem("The current API key cannot be displayed because it is stored in a non-reversible format. Please use the existing API-key configuration/reset workflow to replace it.");
        } else if (!result.configured) {
          setStatus({ configured: false });
        } else {
          setProblem("The current key cannot be displayed right now.");
        }
        setConfirming(false);
        return;
      }
      setSecondsLeft(30);
      setRevealed(result.key);
      setConfirming(false);
    } catch (error) {
      const message = statusMessage(error);
      setNeedsSignIn(/sign in/i.test(message));
      setProblem(message);
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  async function savePolicy() {
    setSaving(true);
    setProblem(null);
    try {
      const result = await savePracticeApiKeyPolicy({ data: { neverExpires, noUsageLimit } });
      if (!result.ok) {
        setProblem(result.error);
        return;
      }
      const next = await practiceApiKeyStatus();
      setStatus(next);
    } catch (error) {
      const message = statusMessage(error);
      setNeedsSignIn(/sign in/i.test(message));
      setProblem(message);
    } finally {
      setSaving(false);
    }
  }
  async function copy() {
    if (!revealed) return;
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(revealed);
      else field.current?.select();
      setCopied(true);
    } catch {
      setProblem("Could not copy. Select the key and copy it manually.");
    }
  }

  return (
    <div className="mt-4 border-t border-line pt-4">
      <p className="text-sm text-ink">Generation key</p>
      {status === null ? <p className="mt-2 text-sm text-muted">Checking the configured key…</p> : null}
      {status && !("configured" in status) ? (
        <p className="mt-2 text-sm text-warn" role="alert">
          {status.error}
        </p>
      ) : null}
      {status && "configured" in status && !status.configured ? <p className="mt-2 text-sm text-muted">No API key is currently configured.</p> : null}
      {status && "configured" in status && status.configured ? (
        <div className="mt-2">
          {status.expirationMessage ? <p className="mt-2 text-sm text-warn">{status.expirationMessage}</p> : null}
          {status.usageMessage ? <p className="mt-2 text-sm text-warn">{status.usageMessage}</p> : null}
          {status.error && status.error !== status.expirationMessage && status.error !== status.usageMessage ? (
            <p className="mt-2 text-sm text-warn" role="alert">
              {status.error}
            </p>
          ) : null}
          {revealed ? (
            <div className="space-y-2">
              <input
                ref={field}
                readOnly
                value={revealed}
                aria-label="Current API key"
                spellCheck={false}
                autoComplete="off"
                className="min-h-11 w-full rounded-md border border-line bg-canvas px-3 font-mono text-sm text-ink"
              />
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-ghost min-h-11" onClick={() => void copy()}>
                  {copied ? "Copied" : "Copy"}
                </button>
                <button type="button" className="btn btn-quiet min-h-11" onClick={hide}>
                  Hide
                </button>
              </div>
              <p className="text-xs text-faint">Hides again in {secondsLeft}s. It is not saved in this browser.</p>
            </div>
          ) : (
            <p className="font-mono text-sm break-all text-muted">{status.masked}</p>
          )}
          {!revealed && !confirming ? (
            <button type="button" className="btn btn-ghost mt-2 min-h-11" onClick={() => setConfirming(true)}>
              Show Current API Key
            </button>
          ) : null}
          {confirming ? (
            <div className="mt-3 rounded-md border border-line bg-canvas p-3" role="dialog" aria-label="Reveal API key">
              <p className="text-sm text-pretty text-ink">
                This will reveal your sensitive API key. Make sure nobody else can see your screen. Continue?
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="btn btn-primary min-h-11" disabled={busy} onClick={() => void reveal()}>
                  {busy ? "Checking…" : "Continue"}
                </button>
                <button type="button" className="btn btn-ghost min-h-11" disabled={busy} onClick={() => setConfirming(false)}>
                  Cancel
                </button>
              </div>
            </div>
          ) : null}
          {status.active ? <p className="mt-2 text-sm text-muted">This key is active for generation.</p> : null}
          {!status.active ? (
            <form
              className="mt-3 space-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                void savePolicy();
              }}
            >
              <label className="flex min-h-11 items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={neverExpires} onChange={(event) => setNeverExpires(event.target.checked)} />
                Never expires
              </label>
              <label className="flex min-h-11 items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={noUsageLimit} onChange={(event) => setNoUsageLimit(event.target.checked)} required />
                No usage limit / Unlimited
              </label>
              <button type="submit" className="btn btn-primary min-h-11" disabled={saving || !neverExpires || !noUsageLimit}>
                {saving ? "Checking…" : "Validate & Save API Key"}
              </button>
              <p className="text-xs text-pretty text-faint">
                xAI does not report an expiration or a usage quota for this key. Rate limits are not a usage quota. Both confirmations are required, and a provider expiration or quota still rejects the key.
              </p>
            </form>
          ) : null}
        </div>
      ) : null}
      {needsSignIn ? (
        <div className="mt-3">
          <SignInButtons />
        </div>
      ) : null}
      {problem ? (
        <p className="mt-2 text-sm text-warn" role="alert">
          {problem}
        </p>
      ) : null}
    </div>
  );
}

function statusMessage(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (/unauthorized/i.test(message)) return "Sign in before viewing the configured key.";
  if (/forbidden/i.test(message)) return "You are not allowed to view this API key.";
  if (/confirmation required/i.test(message)) return "Confirm before the key can be shown.";
  if (/cross-site/i.test(message)) return "Open this page directly to view the configured key.";
  return "The current key cannot be displayed right now.";
}
