import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { TopNav } from "@/components/top-nav";
import { LESSONS, WORLDS, lessonsIn } from "@/lib/curriculum";
import { isUnlocked, useProgress } from "@/lib/progress";

export const Route = createFileRoute("/learn/")({ component: LearnPage });

function LearnPage() {
  const completed = useProgress((state) => state.completed);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const done = ready ? completed : {};

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <TopNav />
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">Command drills</h1>
        <p className="mt-2 max-w-xl text-sm text-pretty text-muted">
          Short exercises, one idea each. Every one is solved by typing Git, not by picking an answer.
          The longer practical set lives under Practice.
        </p>
        <div className="mt-8 space-y-8">
          {WORLDS.map((world) => {
            const lessons = lessonsIn(world.id);
            const worldDone = lessons.filter((lesson) => done[lesson.id]).length;
            return (
              <section key={world.id}>
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="text-lg font-semibold">
                    <span className="mr-2 font-mono text-sm text-accent">0{world.index}</span>
                    {world.title}
                  </h2>
                  <span className="text-xs tabular-nums text-muted">{worldDone}/{lessons.length}</span>
                </div>
                <p className="mt-1 text-sm text-muted">{world.blurb}</p>
                <ol className="mt-3 divide-y divide-line border-y border-line">
                  {lessons.map((lesson) => {
                    const unlocked = isUnlocked(lesson.id, done);
                    const complete = Boolean(done[lesson.id]);
                    return (
                      <li key={lesson.id}>
                        {unlocked ? (
                          <Link to="/learn/$lessonId" params={{ lessonId: lesson.id }} className="flex items-center gap-3 py-3">
                            <span className={complete ? "text-ok" : "text-faint"} aria-hidden>{complete ? "●" : "○"}</span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-medium">{lesson.title}</span>
                              <span className="block truncate text-xs text-muted">{lesson.summary}</span>
                            </span>
                            <span className="text-xs tabular-nums text-faint">{lesson.xp} XP</span>
                          </Link>
                        ) : (
                          <div className="flex items-center gap-3 py-3 text-faint">
                            <span aria-hidden>○</span>
                            <span className="text-sm">{lesson.title}</span>
                            <span className="ml-auto text-xs">Locked</span>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </section>
            );
          })}
        </div>
        <p className="mt-6 text-xs text-faint">{LESSONS.length} lessons. Progress stays in this browser.</p>
      </main>
    </div>
  );
}
