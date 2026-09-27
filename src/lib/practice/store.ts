import { create } from "zustand";
import { persist } from "zustand/middleware";
import { isBandId, type BandId } from "@/lib/practice/bands";
import type { GeneratedTask } from "@/lib/practice/types";

export interface GeneratedSet {
  tasks: GeneratedTask[];
  difficulty: number;
  topic: string;
  count: number;
  note?: string;
}

interface PracticeUiState {
  band: BandId;
  difficulty: number;
  topic: string;
  count: number;
  sets: Partial<Record<BandId, GeneratedSet>>;
  setBand: (band: BandId) => void;
  setDifficulty: (difficulty: number) => void;
  setTopic: (topic: string) => void;
  setCount: (count: number) => void;
  saveSet: (band: BandId, next: GeneratedSet) => void;
}

export const usePracticeLab = create<PracticeUiState>()(
  persist(
    (set) => ({
      band: "beginner",
      difficulty: 4,
      topic: "all",
      count: 5,
      sets: {},
      setBand: (band) => set({ band }),
      setDifficulty: (difficulty) => set({ difficulty }),
      setTopic: (topic) => set({ topic }),
      setCount: (count) => set({ count }),
      saveSet: (band, next) => set((state) => ({ sets: { ...state.sets, [band]: next } })),
    }),
    {
      name: "gitquest-practice",
      version: 1,
      merge: (persisted, current) => {
        const saved = persisted as Partial<PracticeUiState> | undefined;
        const band = saved?.band && isBandId(saved.band) ? saved.band : current.band;
        const difficulty = clamp(saved?.difficulty, 1, 10, current.difficulty);
        const count = saved?.count === 3 || saved?.count === 5 || saved?.count === 8 ? saved.count : current.count;
        const topic = typeof saved?.topic === "string" ? saved.topic : current.topic;
        const sets = saved?.sets && typeof saved.sets === "object" ? saved.sets : {};
        return { ...current, ...saved, band, difficulty, count, topic, sets };
      },
    },
  ),
);

export function findGeneratedTask(id: string) {
  const sets = usePracticeLab.getState().sets;
  for (const set of Object.values(sets)) {
    const found = set?.tasks.find((task) => task.id === id);
    if (found) return found;
  }
  return null;
}

function clamp(value: unknown, min: number, max: number, fallback: number) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) return fallback;
  return number;
}
