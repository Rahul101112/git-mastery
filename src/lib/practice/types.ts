import type { Goal, Lesson } from "@/lib/curriculum";
import type { SetupSpec } from "@/lib/git/engine";
import { difficultyWord, type BandId } from "@/lib/practice/bands";

export interface GeneratedTask {
  id: string;
  title: string;
  level: BandId;
  difficulty: number;
  category: string;
  topic: string;
  scenario: string;
  objective: string;
  concepts: string[];
  hints: string[];
  successCriteria: string[];
  steps: string[];
  setup: SetupSpec;
  goals: Goal[];
  answer: { commands: string[]; explanation: string };
  prBranch?: string;
}

export interface GenerateRequest {
  level: string;
  difficulty: number;
  topic: string;
  count: number;
  regenerate?: boolean;
  avoid?: { title?: string; concepts?: string[] }[];
  seed?: string;
}

export type GenerateResult =
  | { ok: true; tasks: GeneratedTask[]; cached: boolean; note?: string }
  | { ok: false; error: string };

export function toLesson(task: GeneratedTask): Lesson {
  const word = difficultyWord(task.difficulty);
  return {
    id: task.id,
    worldId: task.level,
    title: task.title,
    minutes: 4 + task.difficulty,
    xp: 24 + task.difficulty * 8,
    kind: "command",
    summary: task.objective,
    concept: `This is a ${task.category.toLowerCase()} situation. The graph, the file list, and the staging columns read the repository you are changing.\n\nUseful ideas, not a recipe: ${task.concepts.join(", ")}.`,
    prompt: task.scenario,
    steps: [`Objective: ${task.objective}`, ...task.steps],
    setup: task.setup,
    rules: [],
    goals: task.goals,
    hints: task.hints,
    answer: task.answer,
    track: `${word} ${task.difficulty}/10 · ${task.category}`,
    showOrigin: Boolean(task.prBranch),
    prBranch: task.prBranch,
  };
}
