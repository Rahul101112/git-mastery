import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { TopNav } from "@/components/top-nav";
import { ACHIEVEMENTS, WORLDS, lessonsIn } from "@/lib/curriculum";
import { LAB_WORLDS, labsIn } from "@/lib/lab";
import { MASTERY, MASTERY_LEVELS, masteryIn } from "@/lib/mastery";
import { levelFor, useProgress } from "@/lib/progress";

export const Route = createFileRoute("/progress")({ component: ProgressPage });

function ProgressPage() {
  const xp = useProgress((state) => state.xp);
  const completed = useProgress((state) => state.completed);
  const achievements = useProgress((state) => state.achievements);
  const streak = useProgress((state) => state.streak);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const shownXp = ready ? xp : 0;
  const done = ready ? completed : {};
  const unlocked = ready ? achievements : [];
  const level = levelFor(shownXp);
  const span = level.next ? level.next.xp - level.xp : 1;
  const into = level.next ? Math.min(1, (shownXp - level.xp) / span) : 1;

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <TopNav />
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="text-3xl font-semibold tracking-tight">Progress</h1>
        <p className="mt-2 text-sm text-muted">Saved in this browser. Resetting a challenge does not erase it.</p>
        <section className="mt-6 grid gap-3 sm:grid-cols-3">
          <Card label="Level" value={level.title} detail={`${shownXp} XP`} />
          <Card label="Scenarios" value={`${MASTERY.filter((scenario) => done[scenario.id]).length}/${MASTERY.length}`} detail="Git Mastery" />
          <Card label="Streak" value={streak.count ? `${streak.count} day${streak.count === 1 ? "" : "s"}` : "0"} detail="Finish a scenario to mark today" />
        </section>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-raised" aria-hidden>
          <div className="h-full bg-accent" style={{ width: `${Math.round(into * 100)}%` }} />
        </div>
        <p className="mt-2 text-xs text-faint">
          {level.next ? `${level.next.xp - shownXp} XP to ${level.next.title}` : "Top level"}
        </p>
        <h2 className="mt-8 text-lg font-semibold">Git Mastery</h2>
        <ul className="mt-3 space-y-3">
          {MASTERY_LEVELS.map((levelItem) => {
            const scenarios = masteryIn(levelItem.id);
            const worldDone = scenarios.filter((scenario) => done[scenario.id]).length;
            const pct = Math.round((worldDone / scenarios.length) * 100);
            return (
              <li key={levelItem.id}>
                <div className="flex justify-between text-sm">
                  <Link to="/curriculum" hash={levelItem.id}>{levelItem.title}</Link>
                  <span className="tabular-nums text-muted">{worldDone}/{scenarios.length}</span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-raised">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
        <h2 className="mt-8 text-lg font-semibold">Labs</h2>
        <ul className="mt-3 space-y-3">
          {LAB_WORLDS.map((world) => {
            const labs = labsIn(world.id);
            const worldDone = labs.filter((lab) => done[lab.id]).length;
            const pct = Math.round((worldDone / labs.length) * 100);
            return (
              <li key={world.id}>
                <div className="flex justify-between text-sm">
                  <span>{world.title}</span>
                  <span className="tabular-nums text-muted">{pct}%</span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-raised">
                  <div className="h-full rounded-full bg-info" style={{ width: `${pct}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
        <h2 className="mt-8 text-lg font-semibold">Drills</h2>
        <ul className="mt-3 space-y-3">
          {WORLDS.map((world) => {
            const lessons = lessonsIn(world.id);
            const worldDone = lessons.filter((lesson) => done[lesson.id]).length;
            const pct = Math.round((worldDone / lessons.length) * 100);
            return (
              <li key={world.id}>
                <div className="flex justify-between text-sm">
                  <span>{world.title}</span>
                  <span className="tabular-nums text-muted">{pct}%</span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-raised">
                  <div className="h-full rounded-full bg-info" style={{ width: `${pct}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
        <h2 className="mt-8 text-lg font-semibold">Achievements</h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {ACHIEVEMENTS.map((item) => {
            const have = unlocked.includes(item.id);
            return (
              <li key={item.id} className="rounded-md border border-line bg-panel p-3">
                <p className="text-sm font-medium">{have ? item.title : "Locked"}</p>
                <p className="mt-1 text-xs text-muted">{have ? item.detail : item.title}</p>
              </li>
            );
          })}
          <li className="rounded-md border border-line bg-panel p-3">
            <p className="text-sm font-medium">{unlocked.includes("mastery") ? "Git Mastery" : "Locked"}</p>
            <p className="mt-1 text-xs text-muted">Finish all one hundred scenarios.</p>
          </li>
          <li className="rounded-md border border-line bg-panel p-3">
            <p className="text-sm font-medium">{unlocked.includes("lab-champion") ? "Challenge set" : "Locked"}</p>
            <p className="mt-1 text-xs text-muted">Finish every practical challenge.</p>
          </li>
          <li className="rounded-md border border-line bg-panel p-3">
            <p className="text-sm font-medium">{unlocked.includes("champion") ? "Drill champion" : "Locked"}</p>
            <p className="mt-1 text-xs text-muted">Finish every short drill.</p>
          </li>
        </ul>
        <Link to="/curriculum" className="btn btn-primary mt-8">Continue the curriculum</Link>
      </main>
    </div>
  );
}

function Card({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-md border border-line bg-panel p-3">
      <p className="text-xs text-faint">{label}</p>
      <p className="mt-1 text-lg font-semibold text-balance">{value}</p>
      <p className="text-xs text-muted">{detail}</p>
    </div>
  );
}
