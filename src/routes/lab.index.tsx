import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { TopNav } from "@/components/top-nav";
import { LAB_WORLDS, LABS, labsIn } from "@/lib/lab";
import { useProgress } from "@/lib/progress";

export const Route = createFileRoute("/lab/")({ component: LabPage });

function LabPage() {
  const completed = useProgress((state) => state.completed);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const done = ready ? completed : {};

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <TopNav />
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">Practical challenges</h1>
        <p className="mt-2 max-w-xl text-sm text-pretty text-muted">
          No multiple choice. Type the Git commands. Each step checks off when the repository actually matches, the same way a branch diagram does.
          Open any challenge. Nothing is locked.
        </p>
        <div className="mt-8 space-y-8">
          {LAB_WORLDS.map((world) => {
            const labs = labsIn(world.id);
            const worldDone = labs.filter((lab) => done[lab.id]).length;
            return (
              <section key={world.id}>
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="text-lg font-semibold">
                    <span className="mr-2 font-mono text-sm text-accent">0{world.index}</span>
                    {world.title}
                  </h2>
                  <span className="text-xs tabular-nums text-muted">{worldDone}/{labs.length}</span>
                </div>
                <p className="mt-1 text-sm text-muted">{world.blurb}</p>
                <ol className="mt-3 divide-y divide-line border-y border-line">
                  {labs.map((lab) => {
                    const complete = Boolean(done[lab.id]);
                    return (
                      <li key={lab.id}>
                        <Link to="/lab/$challengeId" params={{ challengeId: lab.id }} className="flex items-center gap-3 py-3">
                          <span className={complete ? "text-ok" : "text-faint"} aria-hidden>{complete ? "●" : "○"}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-medium">{lab.title}</span>
                            <span className="block truncate text-xs text-muted">{lab.summary}</span>
                          </span>
                          <span className="text-xs tabular-nums text-faint">{lab.minutes} min</span>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </section>
            );
          })}
        </div>
        <p className="mt-6 text-xs text-faint">{LABS.length} challenges. Progress stays in this browser. Short command drills are under Learn.</p>
      </main>
    </div>
  );
}
