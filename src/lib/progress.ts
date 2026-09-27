import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ACHIEVEMENTS, LESSONS } from "@/lib/curriculum";
import { LABS } from "@/lib/lab";
import { MASTERY } from "@/lib/mastery";

export interface Completion {
  xp: number;
  hints: number;
  revealed: boolean;
  at: number;
}

interface ProgressState {
  xp: number;
  completed: Record<string, Completion>;
  achievements: string[];
  streak: { count: number; lastDay: string };
  theme: "dark" | "light";
  complete: (id: string, xp: number, hints: number, revealed: boolean) => number;
  toggleTheme: () => void;
  setTheme: (theme: "dark" | "light") => void;
}

function dayString(date = new Date()) {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

function previousDay(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  const value = new Date(year, month - 1, date);
  value.setDate(value.getDate() - 1);
  return dayString(value);
}

export const LEVELS = [
  { xp: 0, title: "Git Beginner" },
  { xp: 80, title: "Snapshot Apprentice" },
  { xp: 220, title: "Branch Explorer" },
  { xp: 420, title: "Merge Practitioner" },
  { xp: 680, title: "History Detective" },
  { xp: 950, title: "Git Power User" },
  { xp: 1300, title: "Remote Publisher" },
  { xp: 1700, title: "Git Expert" },
  { xp: 2300, title: "Rebase Careful" },
  { xp: 3100, title: "History Surgeon" },
  { xp: 4000, title: "Git Mastery" },
];

export function levelFor(xp: number) {
  let current = LEVELS[0];
  for (const level of LEVELS) if (xp >= level.xp) current = level;
  const index = LEVELS.findIndex((level) => level.title === current.title);
  const next = LEVELS[index + 1] ?? null;
  return { ...current, index: index + 1, next };
}

export function scoreLesson(base: number, hints: number, revealed: boolean, attempts: number) {
  if (revealed) return Math.max(8, Math.round(base * 0.4));
  let xp = base;
  if (hints === 0) xp += Math.round(base * 0.2);
  if (attempts <= 1) xp += Math.round(base * 0.1);
  if (hints > 0) xp = Math.round(xp * 0.9);
  return xp;
}

export function isUnlocked(id: string, completed: Record<string, Completion>) {
  const index = LESSONS.findIndex((lesson) => lesson.id === id);
  if (index <= 0) return true;
  return Boolean(completed[LESSONS[index - 1].id]);
}

export const useProgress = create<ProgressState>()(
  persist(
    (set) => ({
      xp: 0,
      completed: {},
      achievements: [],
      streak: { count: 0, lastDay: "" },
      theme: "dark",
      complete: (id, xp, hints, revealed) => {
        let awarded = 0;
        set((state) => {
          const today = dayString();
          let streak = state.streak;
          if (streak.lastDay !== today) {
            streak = {
              count: streak.lastDay === previousDay(today) ? streak.count + 1 : 1,
              lastDay: today,
            };
          }
          if (state.completed[id]) {
            return { streak };
          }
          awarded = xp;
          const completed = { ...state.completed, [id]: { xp, hints, revealed, at: Date.now() } };
          const achievements = new Set(state.achievements);
          for (const achievement of ACHIEVEMENTS) {
            if (completed[achievement.lessonId]) achievements.add(achievement.id);
          }
          if (LESSONS.every((lesson) => completed[lesson.id])) achievements.add("champion");
          if (LABS.every((lab) => completed[lab.id])) achievements.add("lab-champion");
          if (MASTERY.every((scenario) => completed[scenario.id])) achievements.add("mastery");
          return { xp: state.xp + xp, completed, achievements: [...achievements], streak };
        });
        return awarded;
      },
      toggleTheme: () =>
        set((state) => {
          const theme = state.theme === "dark" ? "light" : "dark";
          document.documentElement.dataset.theme = theme;
          return { theme };
        }),
      setTheme: (theme) => {
        document.documentElement.dataset.theme = theme;
        set({ theme });
      },
    }),
    { name: "gitquest" },
  ),
);
