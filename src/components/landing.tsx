import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { GitGraph } from "@/components/git-graph";
import { Mark } from "@/components/mark";
import { TopNav } from "@/components/top-nav";
import { LESSONS } from "@/lib/curriculum";
import { LABS } from "@/lib/lab";
import { MASTERY, MASTERY_LEVELS, masteryIn } from "@/lib/mastery";
import { execute, snapshot, type Repo, createRepo } from "@/lib/git/engine";

const DEMO = [
  "git init",
  "printf '# GitQuest\\n' > README.md",
  "git add README.md",
  "git commit -m \"Initial commit\"",
  "git switch -c feature/login",
  "printf 'auth\\n' > auth.js",
  "git add auth.js",
  "git commit -m \"Add login\"",
  "git switch main",
  "git merge feature/login",
];

export function Landing() {
  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <TopNav />
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 lg:grid-cols-12 lg:py-16">
          <div className="lg:col-span-6">
            <p className="text-sm font-medium text-accent">One hundred scenarios. Type the commands.</p>
            <h1 className="mt-3 max-w-xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
              Git Mastery, practiced in a real repository.
            </h1>
            <p className="mt-4 max-w-xl text-base text-pretty text-muted">
              From the first commit through conflicts, remotes, rebase, bisect, and a company-style rescue.
              Each scenario grades the repository, not a multiple-choice answer. The graph moves because history changed.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/curriculum/$scenarioId" params={{ scenarioId: "m-01" }} className="btn btn-primary">
                Start scenario 1
              </Link>
              <Link to="/curriculum" className="btn btn-ghost">All 100 scenarios</Link>
              <Link to="/practice" className="btn btn-ghost">Generate a scenario</Link>
            </div>
            <dl className="mt-8 grid grid-cols-3 gap-3 text-sm">
              <div>
                <dt className="text-faint">Scenarios</dt>
                <dd className="text-lg font-medium tabular-nums">{MASTERY.length}</dd>
              </div>
              <div>
                <dt className="text-faint">Levels</dt>
                <dd className="text-lg font-medium tabular-nums">{MASTERY_LEVELS.length}</dd>
              </div>
              <div>
                <dt className="text-faint">Also</dt>
                <dd className="text-lg font-medium tabular-nums">{LABS.length + LESSONS.length} drills</dd>
              </div>
            </dl>
          </div>
          <div className="lg:col-span-6">
            <Demo />
          </div>
        </section>
        <section className="border-t border-line">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-12 md:grid-cols-3">
            {[
              ["1", "Read the task", "Each lesson names the repository state you need, not a single magic string."],
              ["2", "Run Git", "init, add, commit, branch, merge, reset, revert, stash, push, fetch, pull."],
              ["3", "See the consequence", "HEAD, branches, the index, and conflicts all move because the repo changed."],
            ].map(([n, title, body]) => (
              <article key={n} className="border-t border-accent pt-4">
                <p className="font-mono text-sm text-accent">{n}</p>
                <h2 className="mt-2 text-lg font-semibold">{title}</h2>
                <p className="mt-2 text-sm text-pretty text-muted">{body}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="border-t border-line">
          <div className="mx-auto max-w-6xl px-4 py-12">
            <h2 className="text-2xl font-semibold text-balance">Eight levels, one hundred scenarios</h2>
            <ol className="mt-6 divide-y divide-line border-y border-line">
              {MASTERY_LEVELS.map((level) => {
                const count = masteryIn(level.id).length;
                const start = masteryIn(level.id)[0];
                const number = start?.title.split(".")[0] ?? String(level.index);
                return (
                  <li key={level.id}>
                    <Link to="/curriculum" hash={level.id} className="grid gap-2 py-4 sm:grid-cols-12 sm:items-baseline">
                      <span className="font-mono text-sm text-accent sm:col-span-1">{String(level.index).padStart(2, "0")}</span>
                      <span className="font-medium sm:col-span-4">{level.title}</span>
                      <span className="text-sm text-muted sm:col-span-5">{level.blurb}</span>
                      <span className="text-xs tabular-nums text-faint sm:col-span-2 sm:text-right">{count} · from {number}</span>
                    </Link>
                  </li>
                );
              })}
            </ol>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/curriculum" className="btn btn-ghost">Open the curriculum</Link>
              <Link to="/lab" className="btn btn-quiet">Shorter challenges</Link>
              <Link to="/learn" className="btn btn-quiet">Command drills</Link>
            </div>
          </div>
        </section>
      </main>
      <footer className="border-t border-line px-4 py-6 text-sm text-faint">
        <div className="mx-auto flex max-w-6xl items-center gap-2">
          <Mark className="size-6" />
          GitQuest
        </div>
      </footer>
    </div>
  );
}

function Demo() {
  const [repo, setRepo] = useState<Repo>(() => createRepo());
  const [log, setLog] = useState<string[]>([]);
  const snap = snapshot(repo);

  useEffect(() => {
    let current = createRepo();
    let step = 0;
    const started = window.setTimeout(() => {
      current = run(current, DEMO[0]);
      setRepo(current);
      setLog([DEMO[0]]);
      step = 1;
    }, 400);
    const timer = window.setInterval(() => {
      if (step >= DEMO.length) {
        current = createRepo();
        step = 0;
        setRepo(current);
        setLog([]);
        return;
      }
      const command = DEMO[step];
      current = run(current, command);
      setRepo(current);
      setLog((prev) => [...prev, command].slice(-5));
      step += 1;
    }, 1300);
    return () => {
      window.clearTimeout(started);
      window.clearInterval(timer);
    };
  }, []);

  return (
    <div className="overflow-hidden rounded-md border border-line bg-panel">
      <div className="flex items-center justify-between border-b border-line px-3 py-2 text-xs text-muted">
        <span>Live repository</span>
        <span className="font-mono">{snap.branch ?? "no branch"}</span>
      </div>
      <div className="grid md:grid-cols-5">
        <pre className="min-h-36 bg-term p-3 font-mono text-xs leading-5 text-term-ink md:col-span-2">
          {log.length === 0 ? "$" : log.map((line) => `$ ${line}`).join("\n")}
        </pre>
        <div className="min-h-36 md:col-span-3">
          <GitGraph snap={snap} fresh={[]} />
        </div>
      </div>
    </div>
  );
}

function run(repo: Repo, command: string) {
  return execute(repo, command).repo;
}
