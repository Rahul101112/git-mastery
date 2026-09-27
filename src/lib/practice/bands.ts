import { MASTERY, MASTERY_LEVELS } from "@/lib/mastery";

export const BAND_IDS = ["beginner", "intermediate", "advanced", "expert"] as const;
export type BandId = (typeof BAND_IDS)[number];

export interface PracticeBand {
  id: BandId;
  title: string;
  blurb: string;
  levels: string[];
}

export const PRACTICE_BANDS: PracticeBand[] = [
  {
    id: "beginner",
    title: "Beginner",
    blurb: "Create a repository, move files through the three areas, and read history.",
    levels: ["fundamentals"],
  },
  {
    id: "intermediate",
    title: "Intermediate",
    blurb: "Branches, merges, conflicts, undo, stash, and tags.",
    levels: ["branching", "undo", "releases"],
  },
  {
    id: "advanced",
    title: "Advanced",
    blurb: "Remotes, a simulated pull request, and rebase before review.",
    levels: ["remotes", "rebase"],
  },
  {
    id: "expert",
    title: "Expert",
    blurb: "Cherry-pick, bisect, reflog rescue, hooks, worktrees, and a production incident.",
    levels: ["investigate", "advanced"],
  },
];

export interface PracticeTopic {
  id: string;
  label: string;
  words: string[];
}

export const PRACTICE_TOPICS: PracticeTopic[] = [
  { id: "all", label: "All Git topics", words: [] },
  { id: "basics", label: "Git basics", words: ["init", "status", "add", "commit", "log", "diff", "restore"] },
  { id: "branches", label: "Branches", words: ["branch", "switch", "checkout"] },
  { id: "merge", label: "Merge", words: ["merge", "fast-forward"] },
  { id: "conflicts", label: "Merge conflicts", words: ["conflict", "merge"] },
  { id: "stash", label: "Stash", words: ["stash"] },
  { id: "reset", label: "Reset", words: ["reset"] },
  { id: "revert", label: "Revert", words: ["revert"] },
  { id: "remotes", label: "Remote", words: ["remote", "fetch", "pull", "push", "clone", "origin"] },
  { id: "github", label: "GitHub", words: ["pull request", "github", "origin", "gh pr"] },
  { id: "tags", label: "Tags", words: ["tag", "release"] },
  { id: "rebase", label: "Rebase", words: ["rebase"] },
  { id: "cherry-pick", label: "Cherry-pick", words: ["cherry-pick", "cherry pick"] },
  { id: "bisect", label: "Bisect", words: ["bisect"] },
  { id: "reflog", label: "Reflog", words: ["reflog"] },
  { id: "hooks", label: "Hooks", words: ["hook"] },
  { id: "worktrees", label: "Worktrees", words: ["worktree"] },
  { id: "submodules", label: "Submodules", words: ["submodule"] },
  { id: "internals", label: "Git internals", words: ["object", "blob", "tree", "sha", "rev-parse"] },
  { id: "cicd", label: "CI/CD", words: ["release", "tag", "deploy", "pipeline", "hotfix"] },
  { id: "security", label: "Git security", words: ["secret", "credential", "hook", "signed", "remove"] },
];

export function isBandId(value: string): value is BandId {
  return (BAND_IDS as readonly string[]).includes(value);
}

export function bandById(id: BandId) {
  return PRACTICE_BANDS.find((band) => band.id === id) ?? PRACTICE_BANDS[0];
}

export function scenariosForBand(id: BandId) {
  const levels = new Set(bandById(id).levels);
  return MASTERY.filter((scenario) => levels.has(scenario.worldId));
}

export function levelMeta(worldId: string) {
  return MASTERY_LEVELS.find((level) => level.id === worldId) ?? null;
}

export function difficultyWord(value: number) {
  if (value <= 3) return "Easy";
  if (value <= 6) return "Medium";
  if (value <= 8) return "Hard";
  return "Expert";
}

export function topicById(id: string) {
  return PRACTICE_TOPICS.find((topic) => topic.id === id) ?? PRACTICE_TOPICS[0];
}

export function topicMatches(topicId: string, text: string) {
  const topic = topicById(topicId);
  if (topic.id === "all") return true;
  const hay = text.toLowerCase();
  return topic.words.some((word) => hay.includes(word));
}
