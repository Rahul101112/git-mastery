import { Link, useRouterState } from "@tanstack/react-router";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { Mark } from "@/components/mark";
import { MASTERY } from "@/lib/mastery";
import { levelFor, useProgress } from "@/lib/progress";
import { cn } from "@/lib/cn";

const LINKS = [
  { to: "/curriculum", label: "Mastery" },
  { to: "/practice", label: "Practice" },
  { to: "/lab", label: "Labs" },
  { to: "/learn", label: "Drills" },
  { to: "/progress", label: "Progress" },
] as const;

export function TopNav() {
  const path = useRouterState({ select: (state) => state.location.pathname });
  const xp = useProgress((state) => state.xp);
  const streak = useProgress((state) => state.streak);
  const completed = useProgress((state) => state.completed);
  const theme = useProgress((state) => state.theme);
  const toggleTheme = useProgress((state) => state.toggleTheme);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
    const apply = () => {
      document.documentElement.dataset.theme = useProgress.getState().theme || "dark";
    };
    apply();
    return useProgress.persist.onFinishHydration(apply);
  }, []);

  const shownXp = ready ? xp : 0;
  const level = levelFor(shownXp);
  const done = ready ? MASTERY.filter((scenario) => completed[scenario.id]).length : 0;

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 overflow-hidden border-b border-line bg-panel px-2 sm:gap-4 sm:px-4">
      <Link to="/" className="flex shrink-0 items-center gap-2 font-semibold tracking-tight text-ink">
        <Mark />
        <span className="hidden sm:inline">GitQuest</span>
      </Link>
      <nav className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto" aria-label="Primary">
        {LINKS.map((link) => {
          const active = path === link.to || path.startsWith(`${link.to}/`);
          return (
            <Link
              key={link.to}
              to={link.to}
              className={cn(
                "shrink-0 rounded-md px-2 py-2 text-sm",
                active ? "bg-raised text-ink" : "text-muted hover:text-ink",
              )}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
      <div className="flex shrink-0 items-center gap-1 sm:gap-3">
        <div className="hidden items-center gap-3 text-xs text-muted md:flex">
          <span className="tabular-nums">{done}/{MASTERY.length} scenarios</span>
          <span className="tabular-nums">{ready && streak.count > 0 ? `${streak.count} day streak` : "Streak"}</span>
        </div>
        <div className="text-right leading-tight">
          <div className="text-sm font-medium tabular-nums text-ink">{shownXp} XP</div>
          <div className="hidden text-xs text-muted sm:block">{level.title}</div>
        </div>
        <button
          type="button"
          className="btn btn-quiet size-10 px-0"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
        >
          {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </button>
      </div>
    </header>
  );
}
