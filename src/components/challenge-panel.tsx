import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { useState } from "react";
import type { Lesson } from "@/lib/curriculum";
import { WORLDS } from "@/lib/curriculum";
import { MASTERY_LEVELS } from "@/lib/mastery";
import { cn } from "@/lib/cn";

export function ChallengePanel({
  lesson,
  practiceTitle,
  practiceDetail,
  failures,
  hintsUsed,
  revealed,
  result,
  goals,
  upcoming,
  showOrigin,
  prBranch,
  originReady,
  onMergeOrigin,
  onHint,
  onReveal,
  onRunAnswer,
  onReset,
}: {
  lesson: Lesson | null;
  practiceTitle?: string;
  practiceDetail?: string;
  failures: string[];
  hintsUsed: number;
  revealed: boolean;
  result: { xp: number; already: boolean } | null;
  goals?: { label: string; state: "done" | "now" | "todo" }[];
  upcoming?: { id: string; title: string; dest: "lab" | "learn" | "curriculum" | "practice" } | null;
  showOrigin?: boolean;
  prBranch?: string;
  originReady?: boolean;
  onMergeOrigin?: () => void;
  onHint: () => void;
  onReveal: () => void;
  onRunAnswer: () => void;
  onReset: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  if (!lesson) {
    return (
      <section className="pane" aria-label="Practice">
        <header className="pane-h">
          <div>
            <p className="text-xs font-medium tracking-wide text-faint uppercase">Practice</p>
            <h1 className="text-lg font-semibold text-balance">{practiceTitle}</h1>
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-auto px-4 py-4">
          <p className="text-sm text-pretty text-muted">{practiceDetail}</p>
          <p className="mt-4 text-sm text-muted">
            Nothing here is graded. The graph, file tree, and staging columns all read the repository you are changing.
          </p>
          <button type="button" className="btn btn-ghost mt-4" onClick={onReset}>Reset scenario</button>
        </div>
      </section>
    );
  }

  const world = WORLDS.find((item) => item.id === lesson.worldId);
  const level = MASTERY_LEVELS.find((item) => item.id === lesson.worldId);
  const kicker = level
    ? `Level ${level.index} · ${level.title}`
    : world
      ? `World ${world.index} · ${world.title}`
      : lesson.track ?? "Practice";
  const done = goals?.filter((goal) => goal.state === "done").length ?? 0;

  return (
    <section className="pane" aria-label="Challenge">
      <header className="pane-h">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-wide text-faint uppercase">{kicker}</p>
          <h1 className="truncate text-lg font-semibold text-balance">{lesson.title}</h1>
        </div>
        <p className="shrink-0 text-sm tabular-nums text-muted">+{lesson.xp} XP</p>
      </header>
      <div className="min-h-0 flex-1 space-y-4 overflow-auto px-4 py-4">
        <div className="rounded-md border border-line bg-raised p-3">
          <p className="text-xs font-medium tracking-wide text-faint uppercase">Task</p>
          <p className="mt-1 text-sm text-pretty text-ink">{lesson.prompt}</p>
          {lesson.steps ? (
            <ol className="mt-3 list-decimal space-y-1 pl-4 text-sm text-muted">
              {lesson.steps.map((step) => <li key={step}>{step}</li>)}
            </ol>
          ) : null}
        </div>
        {goals && goals.length > 0 ? (
          <ol className="space-y-2" aria-label="Steps">
            {goals.map((goal, index) => (
              <li key={goal.label} className="flex items-start gap-2 text-sm">
                <span
                  className={cn(
                    "mt-0.5 grid size-4 shrink-0 place-items-center rounded-sm border",
                    goal.state === "done" && "border-ok bg-ok text-canvas",
                    goal.state === "now" && "border-accent",
                    goal.state === "todo" && "border-line",
                  )}
                  aria-hidden
                >
                  {goal.state === "done" ? <Check className="size-3" /> : null}
                </span>
                <span className={cn(goal.state === "todo" ? "text-faint" : "text-ink")}>
                  <span className="mr-1 tabular-nums text-faint">{index + 1}.</span>
                  {goal.label}
                </span>
              </li>
            ))}
            <li className="text-xs tabular-nums text-faint">{done}/{goals.length} steps</li>
          </ol>
        ) : null}
        {showOrigin ? (
          <div className="rounded-md border border-line bg-raised p-3">
            <p className="text-xs font-medium tracking-wide text-faint uppercase">Origin</p>
            <p className="mt-1 text-sm text-pretty text-muted">
              GitHub is simulated. After <span className="text-ink">{prBranch}</span> is on origin, merge the pull request. Local main does not move until you pull.
            </p>
            <button type="button" className="btn btn-primary mt-3" disabled={!originReady || Boolean(result)} onClick={onMergeOrigin}>
              Merge pull request
            </button>
            <p className="mt-2 font-mono text-xs text-faint">gh pr merge {prBranch}</p>
          </div>
        ) : null}
        {lesson.id.startsWith("m-") ? (
          <details className="rounded-md border border-line px-3 py-2">
            <summary className="cursor-pointer text-xs font-medium tracking-wide text-faint uppercase">Reason about it</summary>
            <ol className="mt-2 list-decimal space-y-1 pl-4 text-sm text-muted">
              <li>What state is Git in right now?</li>
              <li>Which area changes: working tree, index, or history?</li>
              <li>Are you adding history, or rewriting it?</li>
              <li>Is this commit only local, or already public?</li>
              <li>Could this lose work, and how would you get it back?</li>
            </ol>
          </details>
        ) : null}
        {lesson.concept.split("\n\n").map((paragraph) => (
          <p key={paragraph.slice(0, 32)} className="text-sm text-pretty text-muted">{paragraph}</p>
        ))}
        {!result && failures.length > 0 ? (
          <div>
            <p className="text-xs font-medium tracking-wide text-faint uppercase">Still needed</p>
            <ul className="mt-2 space-y-2">
              {failures.slice(0, 3).map((failure) => (
                <li key={failure} className="text-sm text-pretty text-muted">{failure}</li>
              ))}
            </ul>
          </div>
        ) : null}
        {hintsUsed > 0 ? (
          <div className="space-y-2">
            {lesson.hints.slice(0, hintsUsed).map((hint, index) => (
              <p key={hint} className="rounded-md border border-line px-3 py-2 text-sm text-ink">
                Hint {index + 1}. {hint}
              </p>
            ))}
          </div>
        ) : null}
        {revealed ? (
          <div className="rounded-md border border-line bg-raised p-3">
            <p className="text-xs font-medium tracking-wide text-faint uppercase">Answer</p>
            <pre className="mt-2 overflow-auto font-mono text-sm text-ink">{lesson.answer.commands.join("\n")}</pre>
            <p className="mt-2 text-sm text-pretty text-muted">{lesson.answer.explanation}</p>
            {lesson.answer.commands.length > 0 ? (
              <button type="button" className="btn btn-ghost mt-3" onClick={onRunAnswer}>Run these commands</button>
            ) : null}
          </div>
        ) : null}
        {result ? (
          <div className="rise rounded-md border border-line bg-raised p-3">
            <p className="text-sm font-medium text-ok">{result.already ? "Already completed" : "Challenge complete"}</p>
            <p className="mt-1 text-sm text-muted">
              {result.already ? "No extra XP this time." : `+${result.xp} XP`}
              {revealed ? " Revealing the answer reduced the reward." : ""}
            </p>
            {upcoming?.dest === "lab" ? (
              <Link to="/lab/$challengeId" params={{ challengeId: upcoming.id }} className="btn btn-primary mt-3">
                Next: {upcoming.title}
              </Link>
            ) : upcoming?.dest === "curriculum" ? (
              <Link to="/curriculum/$scenarioId" params={{ scenarioId: upcoming.id }} className="btn btn-primary mt-3">
                Next: {upcoming.title}
              </Link>
            ) : upcoming?.dest === "practice" ? (
              <Link to="/practice" className="btn btn-primary mt-3">
                {upcoming.title}
              </Link>
            ) : upcoming ? (
              <Link to="/learn/$lessonId" params={{ lessonId: upcoming.id }} className="btn btn-primary mt-3">
                Next: {upcoming.title}
              </Link>
            ) : (
              <Link to="/progress" className="btn btn-primary mt-3">See your progress</Link>
            )}
          </div>
        ) : null}
      </div>
      <footer className="flex flex-wrap gap-2 border-t border-line p-3">
        <button type="button" className="btn btn-ghost" onClick={onHint} disabled={hintsUsed >= lesson.hints.length || Boolean(result)}>
          Hint
        </button>
        {!revealed && !result ? (
          confirm ? (
            <>
              <button type="button" className="btn btn-primary" onClick={() => { setConfirm(false); onReveal(); }}>
                Reveal anyway
              </button>
              <button type="button" className="btn btn-quiet" onClick={() => setConfirm(false)}>Keep trying</button>
            </>
          ) : (
            <button type="button" className="btn btn-quiet" onClick={() => setConfirm(true)}>Reveal answer</button>
          )
        ) : null}
        <button type="button" className="btn btn-quiet ml-auto" onClick={onReset}>Reset challenge</button>
      </footer>
    </section>
  );
}
