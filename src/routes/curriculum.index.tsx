import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { TopNav } from "@/components/top-nav";
import { MASTERY, MASTERY_LEVELS, masteryIn } from "@/lib/mastery";
import { PRACTICE_BANDS, scenariosForBand } from "@/lib/practice/bands";
import { useProgress } from "@/lib/progress";

export const Route = createFileRoute("/curriculum/")({ component: CurriculumPage });

function CurriculumPage() {
  const completed = useProgress((state) => state.completed);
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState("");
  useEffect(() => setReady(true), []);
  const done = ready ? completed : {};
  const needle = query.trim().toLowerCase();

  const visible = useMemo(
    () =>
      MASTERY_LEVELS.map((level) => ({
        level,
        scenarios: masteryIn(level.id).filter((scenario) => {
          if (!needle) return true;
          return `${scenario.title} ${scenario.summary} ${scenario.prompt}`.toLowerCase().includes(needle);
        }),
      })).filter((group) => group.scenarios.length > 0),
    [needle],
  );

  const finished = MASTERY.filter((scenario) => done[scenario.id]).length;
  const next = MASTERY.find((scenario) => !done[scenario.id]) ?? MASTERY[0];

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <TopNav />
      <main className="mx-auto max-w-3xl px-4 py-8">
        <p className="text-sm font-medium text-accent">Four levels · one hundred scenarios</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-balance">Git Mastery</h1>
        <p className="mt-2 max-w-xl text-sm text-pretty text-muted">
          The built-in bank, grouped from beginner to expert. You type the commands. The graph, the index, and the working tree change because the repository changed.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Link to="/curriculum/$scenarioId" params={{ scenarioId: next.id }} className="btn btn-primary">
            {finished === 0 ? "Start scenario 1" : finished === MASTERY.length ? "Review scenario 1" : `Continue scenario ${next.title.split(".")[0]}`}
          </Link>
          <span className="text-sm tabular-nums text-muted">{finished}/{MASTERY.length} complete</span>
        </div>
        <label className="mt-6 block">
          <span className="sr-only">Search scenarios</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search: rebase, reflog, conflict, stash…"
            className="w-full rounded-md border border-line bg-panel px-3 py-2 text-sm text-ink outline-none placeholder:text-faint"
          />
        </label>
        <nav className="mt-4 flex gap-2 overflow-x-auto pb-1" aria-label="Levels">
          {PRACTICE_BANDS.map((band) => (
            <a key={band.id} href={`#${band.id}`} className="btn btn-quiet shrink-0">
              {band.title}
            </a>
          ))}
        </nav>
        <div className="mt-6 space-y-12">
          {PRACTICE_BANDS.map((band) => {
            const bandScenarios = scenariosForBand(band.id);
            const groups = band.levels
              .map((levelId) => {
                const level = MASTERY_LEVELS.find((item) => item.id === levelId);
                const fromVisible = visible.find((group) => group.level.id === levelId);
                return level && fromVisible ? { level, scenarios: fromVisible.scenarios } : null;
              })
              .filter((group): group is NonNullable<typeof group> => group !== null && group.scenarios.length > 0);
            if (!groups.length) return null;
            const bandDone = bandScenarios.filter((scenario) => done[scenario.id]).length;
            return (
              <section key={band.id} id={band.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <h2 className="text-xl font-semibold">{band.title}</h2>
                  <span className="text-xs tabular-nums text-muted">{bandDone}/{bandScenarios.length}</span>
                </div>
                <p className="mt-1 text-sm text-muted">{band.blurb}</p>
                <Link to="/practice" search={{ band: band.id }} className="btn btn-ghost mt-3 min-h-11">
                  Generate new tasks
                </Link>
                <div className="mt-6 space-y-8">
                  {groups.map(({ level, scenarios }) => {
                    const all = masteryIn(level.id);
                    const levelDone = all.filter((scenario) => done[scenario.id]).length;
                    return (
                      <section key={level.id} id={level.id}>
                        <div className="flex items-baseline justify-between gap-3">
                          <h3 className="text-lg font-semibold">
                            <span className="mr-2 font-mono text-sm text-accent">{String(level.index).padStart(2, "0")}</span>
                            {level.title}
                          </h3>
                          <span className="text-xs tabular-nums text-muted">{levelDone}/{all.length}</span>
                        </div>
                        <p className="mt-1 text-sm text-muted">{level.blurb}</p>
                        <ol className="mt-3 divide-y divide-line border-y border-line">
                          {scenarios.map((scenario) => {
                            const complete = Boolean(done[scenario.id]);
                            const number = scenario.title.split(".")[0] ?? "";
                            return (
                              <li key={scenario.id}>
                                <Link
                                  to="/curriculum/$scenarioId"
                                  params={{ scenarioId: scenario.id }}
                                  className="flex items-center gap-3 py-3"
                                >
                                  <span className={complete ? "text-ok" : "text-faint"} aria-hidden>
                                    {complete ? "●" : "○"}
                                  </span>
                                  <span className="w-8 shrink-0 font-mono text-xs tabular-nums text-faint">{number}</span>
                                  <span className="min-w-0 flex-1">
                                    <span className="block text-sm font-medium">{scenario.title.replace(/^\d+\.\s*/, "")}</span>
                                    <span className="block truncate text-xs text-muted">{scenario.summary}</span>
                                  </span>
                                  <span className="hidden text-xs tabular-nums text-faint sm:inline">{scenario.minutes} min</span>
                                </Link>
                              </li>
                            );
                          })}
                        </ol>
                      </section>
                    );
                  })}
                </div>
              </section>
            );
          })}
          {visible.length === 0 ? (
            <p className="text-sm text-muted">No scenario matches that. Try a command: merge, reset, cherry-pick.</p>
          ) : null}
        </div>
        <section className="mt-10 border-t border-line pt-6">
          <h2 className="text-lg font-semibold">Before you type</h2>
          <p className="mt-2 text-sm text-pretty text-muted">
            The point is not to memorize flags. For every scenario, be able to say what state Git is in, which area you are changing, whether you are adding history or rewriting it, and how you would recover.
          </p>
        </section>
      </main>
    </div>
  );
}
