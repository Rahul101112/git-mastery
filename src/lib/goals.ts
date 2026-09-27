import type { Goal } from "@/lib/curriculum";
import { checkRules } from "@/lib/check";
import { buildSetup, execute, type Repo, type SetupSpec } from "@/lib/git/engine";

export function splitChain(input: string): string[] {
  const parts: string[] = [];
  let current = "";
  let quote: string | null = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      current += ch;
      if (ch === quote && input[i - 1] !== "\\") quote = null;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      current += ch;
      continue;
    }
    if ((ch === "&" && input[i + 1] === "&") || ch === ";") {
      if (current.trim()) parts.push(current.trim());
      current = "";
      if (ch === "&") i += 1;
      continue;
    }
    if (ch === "\n") {
      if (current.trim()) parts.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

export function piecesOf(commands: string[]) {
  return commands.flatMap((command) => splitChain(command));
}

function latchThrough(repo: Repo, since: string[], goals: Goal[], latched: number) {
  let sim = repo;
  let cursor = since;
  let next = latched;
  let advanced: Goal | null = null;
  while (next < goals.length && checkRules(sim, cursor, goals[next].rules).length === 0) {
    const goal = goals[next];
    next += 1;
    cursor = [];
    if (goal.advance) {
      advanced = goal;
      sim = buildSetup(goal.advance);
      break;
    }
  }
  return { latched: next, since: cursor, advanced, repo: sim };
}

export function gradePhase(start: Repo, commands: string[], goals: Goal[]) {
  let sim = structuredClone(start);
  let latched = 0;
  let since: string[] = [];
  for (const piece of piecesOf(commands)) {
    sim = execute(sim, piece).repo;
    since.push(piece);
    const step = latchThrough(sim, since, goals, latched);
    sim = step.repo;
    latched = step.latched;
    since = step.since;
    if (step.advanced) return { latched, failures: [] as string[], advance: true as const };
  }
  const failures = latched < goals.length ? checkRules(sim, since, goals[latched].rules) : [];
  return { latched, failures, advance: false as const };
}

export interface TranscriptLine {
  command: string;
  stdout: string;
  stderr: string;
  explanation: string | null;
  note: string | null;
}

export function walkScript(setup: SetupSpec, commands: string[], goals: Goal[]) {
  const entries: TranscriptLine[] = [];
  let repo = buildSetup(setup);
  let latched = 0;
  let since: string[] = [];
  for (const piece of piecesOf(commands)) {
    const result = execute(repo, piece);
    repo = result.repo;
    since.push(piece);
    const step = latchThrough(repo, since, goals, latched);
    latched = step.latched;
    since = step.since;
    let note: string | null = null;
    if (step.advanced) {
      note = step.advanced.advanceNote ?? "Loaded a fresh repository for the next part.";
      repo = step.repo;
    }
    entries.push({
      command: piece,
      stdout: result.stdout,
      stderr: result.stderr,
      explanation: result.explanation,
      note,
    });
  }
  const failures = latched < goals.length ? checkRules(repo, since, goals[latched].rules) : [];
  return { entries, repo, latched, failures };
}
