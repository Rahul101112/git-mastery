import { Link } from "@tanstack/react-router";
import { ApiKeyReveal } from "@/components/api-key-reveal";
import { RefreshCw, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { TopNav } from "@/components/top-nav";
import { buildSetup, snapshot } from "@/lib/git/engine";
import {
  PRACTICE_BANDS,
  PRACTICE_TOPICS,
  bandById,
  difficultyWord,
  isBandId,
  levelMeta,
  scenariosForBand,
  topicMatches,
  topicStretch,
  type BandId,
} from "@/lib/practice/bands";
import { generatePracticeTasks } from "@/lib/practice/generate";
import { usePracticeLab } from "@/lib/practice/store";
import type { GeneratedTask } from "@/lib/practice/types";
import { useProgress } from "@/lib/progress";
import { cn } from "@/lib/cn";

const STAGES = [
  "Generating realistic Git scenarios...",
  "Analyzing difficulty...",
  "Creating repository situations...",
  "Building practical challenges...",
  "Validating scenarios...",
];

export function PracticeLab({ initialBand }: { initialBand?: string }) {
  const storedBand = usePracticeLab((state) => state.band);
  const storedDifficulty = usePracticeLab((state) => state.difficulty);
  const storedTopic = usePracticeLab((state) => state.topic);
  const storedCount = usePracticeLab((state) => state.count);
  const sets = usePracticeLab((state) => state.sets);
  const setBand = usePracticeLab((state) => state.setBand);
  const setDifficulty = usePracticeLab((state) => state.setDifficulty);
  const setTopic = usePracticeLab((state) => state.setTopic);
  const setCount = usePracticeLab((state) => state.setCount);
  const saveSet = usePracticeLab((state) => state.saveSet);
  const completed = useProgress((state) => state.completed);
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState<BandId | null>(null);
  const [stage, setStage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [hints, setHints] = useState<Record<string, number>>({});

  useEffect(() => {
    setReady(true);
  }, []);
  useEffect(() => {
    if (initialBand && isBandId(initialBand)) setBand(initialBand);
  }, [initialBand, setBand]);
  useEffect(() => {
    if (!pending) return undefined;
    const timer = window.setInterval(() => setStage((value) => (value + 1) % STAGES.length), 900);
    return () => window.clearInterval(timer);
  }, [pending]);

  const band = ready && isBandId(storedBand) ? storedBand : initialBand && isBandId(initialBand) ? initialBand : "beginner";
  const difficulty = ready ? storedDifficulty : 4;
  const topic = ready ? storedTopic : "all";
  const count = ready ? clampCount(storedCount) : 5;
  const current = bandById(band);
  const generated = ready ? sets[band] : undefined;
  const builtIn = useMemo(() => {
    return scenariosForBand(band).filter((scenario) =>
      topicMatches(topic, `${scenario.title} ${scenario.summary} ${scenario.prompt} ${scenario.concept}`),
    );
  }, [band, topic]);
  const visibleBuiltIn = showAll ? builtIn : builtIn.slice(0, 6);
  const stretch = topicStretch(band, topic);

  async function generate(regenerate: boolean) {
    const requested = band;
    const target = clampCount(count);
    setPending(requested);
    setStage(0);
    setError(null);
    setProgress(null);
    const collected: GeneratedTask[] = [];
    const seen = new Set<string>();
    let note: string | undefined;
    try {
      for (let start = 0; start < target; ) {
        const ask = Math.min(4, target - start);
        setProgress(`Checking scenarios ${start + 1}–${Math.min(target, start + ask)} of ${target}.`);
        const avoid = [
          ...Object.values(usePracticeLab.getState().sets).flatMap((set) => set?.tasks.map((task) => ({ title: task.title, concepts: task.concepts })) ?? []),
          ...collected.map((task) => ({ title: task.title, concepts: task.concepts })),
        ];
        const result = await generatePracticeTasks({
          data: {
            level: requested,
            difficulty,
            topic,
            count: ask,
            regenerate: regenerate || start > 0,
            avoid,
            seed: `${Date.now().toString(36)}-${start}`,
          },
        });
        if (!result.ok) {
          if (collected.length === 0) {
            setError(result.error);
            return;
          }
          note = `Saved ${collected.length} of ${target}. ${result.error}`;
          break;
        }
        const fresh = result.tasks.filter((task) => {
          const key = task.title.toLowerCase();
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        if (fresh.length === 0) {
          const why = result.note ?? "No further scenario survived the repository check.";
          if (collected.length === 0) {
            setError(why);
            return;
          }
          note = `Saved ${collected.length} of ${target}. ${why}`;
          break;
        }
        collected.push(...fresh);
        start += ask;
        if (fresh.length < ask) {
          note = result.note ?? `Kept ${collected.length} of ${target}. The rest did not match a solvable repository.`;
          break;
        }
      }
      saveSet(requested, {
        tasks: collected,
        difficulty,
        topic,
        count: target,
        note,
      });
    } catch {
      if (collected.length > 0) {
        saveSet(requested, {
          tasks: collected,
          difficulty,
          topic,
          count: target,
          note: `Saved ${collected.length} of ${target}. The next batch did not finish.`,
        });
      } else {
        setError("The lab could not finish that request. Try fewer tasks, a lower difficulty, or move this topic up a level. The built-in set is unchanged.");
      }
    } finally {
      setPending(null);
      setProgress(null);
    }
  }

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <TopNav />
      <main className="mx-auto max-w-3xl px-4 py-8">
        <p className="text-sm font-medium text-accent">Practice lab</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-balance">Solve the repository, not a quiz.</h1>
        <p className="mt-2 max-w-xl text-sm text-pretty text-muted">
          One hundred built-in scenarios stay in the bank. Generate adds a fresh set for the level you are looking at. Each one is a workplace incident with a real starting repository.
        </p>

        <div className="mt-6 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Level">
          {PRACTICE_BANDS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={item.id === band}
              className={cn("btn min-h-11 shrink-0", item.id === band ? "btn-primary" : "btn-ghost")}
              onClick={() => {
                setBand(item.id);
                setShowAll(false);
                setError(null);
              }}
            >
              {item.title}
            </button>
          ))}
        </div>

        <section className="mt-4 rounded-md border border-line bg-panel p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="flex items-baseline justify-between text-sm">
                <span>Difficulty</span>
                <span className="tabular-nums text-muted">
                  {difficultyWord(difficulty)} · {difficulty}/10
                </span>
              </span>
              <input
                type="range"
                min={1}
                max={10}
                step={1}
                value={difficulty}
                onChange={(event) => setDifficulty(Number(event.target.value))}
                aria-valuemin={1}
                aria-valuemax={10}
                aria-valuenow={difficulty}
                aria-valuetext={`${difficultyWord(difficulty)} ${difficulty} of 10`}
                className="mt-3 w-full accent-accent"
              />
              <span className="mt-1 flex justify-between text-xs text-faint">
                <span>Easy</span>
                <span>Expert</span>
              </span>
            </label>
            <label className="block text-sm">
              Topic
              <select
                value={PRACTICE_TOPICS.some((item) => item.id === topic) ? topic : "all"}
                onChange={(event) => setTopic(event.target.value)}
                className="mt-1 min-h-11 w-full rounded-md border border-line bg-canvas px-3 text-sm text-ink"
              >
                {PRACTICE_TOPICS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              Number of tasks
              <input
                type="number"
                min={1}
                max={100}
                step={1}
                inputMode="numeric"
                value={count}
                onChange={(event) => setCount(clampCount(Number(event.target.value)))}
                aria-label="Number of tasks"
                className="mt-1 min-h-11 w-full rounded-md border border-line bg-canvas px-3 text-sm text-ink"
              />
            </label>
          </div>
          <p className="mt-3 text-xs text-faint">Any number from 1 to 100. Each scenario is built and checked a few at a time, so a large set takes longer.</p>
          {stretch ? <p className="mt-2 text-xs text-warn">{stretch}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary min-h-11" disabled={pending !== null} onClick={() => generate(false)}>
              <Sparkles className="size-4" />
              Generate new tasks
            </button>
            <button
              type="button"
              className="btn btn-ghost min-h-11"
              disabled={pending !== null || !generated?.tasks.length}
              onClick={() => generate(true)}
            >
              <RefreshCw className="size-4" />
              Regenerate
            </button>
          </div>
          <ApiKeyReveal />
        </section>

        <section className="mt-8" aria-busy={pending === band}>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-semibold">{current.title} · generated</h2>
            <span className="text-xs tabular-nums text-muted">{generated?.tasks.length ?? 0} tasks</span>
          </div>
          <p className="mt-1 text-sm text-muted">{current.blurb}</p>
          {pending === band ? (
            <p className="mt-4 rounded-md border border-line bg-panel px-3 py-3 text-sm" role="status">
              {progress ?? STAGES[stage]} The rest of the lab stays usable.
            </p>
          ) : null}
          {error ? (
            <p className="mt-4 text-sm text-warn" role="alert">
              {error}
            </p>
          ) : null}
          {generated?.note ? <p className="mt-3 text-sm text-muted">{generated.note}</p> : null}
          {generated?.tasks.length ? (
            <div className={cn("mt-4 space-y-3", pending === band && "opacity-60")}>
              {generated.tasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  hintsShown={hints[task.id] ?? 0}
                  done={Boolean(ready && completed[task.id])}
                  onHint={() => setHints((state) => ({ ...state, [task.id]: Math.min(task.hints.length, (state[task.id] ?? 0) + 1) }))}
                />
              ))}
            </div>
          ) : pending === band ? null : (
            <p className="mt-4 text-sm text-muted">
              No generated scenarios for {current.title} yet. The built-in bank below is the default set.
            </p>
          )}
        </section>

        <section className="mt-10">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-semibold">Built-in · {current.title}</h2>
            <span className="text-xs tabular-nums text-muted">
              {builtIn.length}/{scenariosForBand(band).length}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">These stay put when you generate. Other levels are unchanged.</p>
          <ol className="mt-3 divide-y divide-line border-y border-line">
            {visibleBuiltIn.map((scenario) => {
              const meta = levelMeta(scenario.worldId);
              const number = scenario.title.split(".")[0] ?? "";
              const complete = Boolean(ready && completed[scenario.id]);
              return (
                <li key={scenario.id}>
                  <Link to="/curriculum/$scenarioId" params={{ scenarioId: scenario.id }} className="flex items-center gap-3 py-3">
                    <span className={complete ? "text-ok" : "text-faint"} aria-hidden>
                      {complete ? "●" : "○"}
                    </span>
                    <span className="w-8 shrink-0 font-mono text-xs tabular-nums text-faint">{number}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{scenario.title.replace(/^\d+\.\s*/, "")}</span>
                      <span className="block truncate text-xs text-muted">
                        {meta ? `${meta.title} · ` : ""}
                        {scenario.summary}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
          {builtIn.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No built-in scenario matches that topic. Generate a set, or switch the topic back to all.</p>
          ) : null}
          {builtIn.length > 6 ? (
            <button type="button" className="btn btn-quiet mt-3 min-h-11" onClick={() => setShowAll((value) => !value)}>
              {showAll ? "Show fewer" : `Show all ${builtIn.length}`}
            </button>
          ) : null}
        </section>

        <p className="mt-8 text-sm text-muted">
          <Link to="/practice/sandbox" className="text-ink underline decoration-line underline-offset-4">
            Open the sandbox
          </Link>
          <span> to practice with no goal, or load a copy of your own GitHub repository.</span>
        </p>
      </main>
    </div>
  );
}

function TaskCard({
  task,
  hintsShown,
  done,
  onHint,
}: {
  task: GeneratedTask;
  hintsShown: number;
  done: boolean;
  onHint: () => void;
}) {
  const preview = useMemo(() => previewTask(task), [task]);
  return (
    <article className="rounded-md border border-line bg-panel p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-base font-semibold text-balance">{task.title}</h3>
        <span className="shrink-0 text-xs tabular-nums text-muted">{task.difficulty}/10</span>
      </div>
      <p className="mt-1 text-xs text-faint">
        {task.category}
        {done ? " · completed" : ""}
      </p>
      <p className="mt-3 text-sm text-pretty text-muted">{task.scenario}</p>
      <p className="mt-3 text-sm text-pretty">
        <span className="text-faint">Objective. </span>
        {task.objective}
      </p>
      <p className="mt-2 text-xs text-muted">{task.concepts.join(" · ")}</p>
      {preview ? (
        <div className="mt-3 rounded-md border border-line bg-canvas px-3 py-2 font-mono text-xs text-muted">
          <p>
            {preview.branch} · {preview.commits} commit{preview.commits === 1 ? "" : "s"} · {preview.branchCount} branch
            {preview.branchCount === 1 ? "" : "es"}
          </p>
          <ul className="mt-1 space-y-0.5">
            {preview.files.length === 0 ? <li>working tree clean</li> : null}
            {preview.files.map((file) => (
              <li key={file.path}>
                {file.path} · {file.status}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {hintsShown > 0 ? (
        <div className="mt-3 space-y-2">
          {task.hints.slice(0, hintsShown).map((hint, index) => (
            <p key={hint} className="text-sm text-ink">
              Hint {index + 1}. {hint}
            </p>
          ))}
        </div>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/practice/$taskId" params={{ taskId: task.id }} className="btn btn-primary min-h-11">
          Start challenge
        </Link>
        <button type="button" className="btn btn-ghost min-h-11" onClick={onHint} disabled={hintsShown >= task.hints.length}>
          Hint
        </button>
      </div>
    </article>
  );
}

function clampCount(value: number) {
  if (!Number.isInteger(value)) return 5;
  return Math.min(100, Math.max(1, value));
}

function previewTask(task: GeneratedTask) {
  try {
    const snap = snapshot(buildSetup(task.setup));
    const branches = snap.branches.filter((branch) => !branch.remote);
    return {
      branch: snap.branch ?? (snap.detached ? "detached" : "no branch"),
      commits: snap.commits.length,
      branchCount: Math.max(1, branches.length),
      files: snap.files.filter((file) => file.status !== "clean" && file.status !== "ignored").slice(0, 5),
    };
  } catch {
    return null;
  }
}

