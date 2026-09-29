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
  { id: "basics", label: "Git basics", words: ["init", "status", "add", "commit"] },
  { id: "areas", label: "Working tree, index, HEAD", words: ["index", "staging", "working tree", "add", "commit"] },
  { id: "diff", label: "Diff", words: ["diff", "patch", "staged"] },
  { id: "log", label: "Log and show", words: ["log", "show", "history"] },
  { id: "commit", label: "Commits", words: ["commit", "message"] },
  { id: "amend", label: "Amend", words: ["amend"] },
  { id: "gitignore", label: "Gitignore", words: ["gitignore", "ignore", "untrack"] },
  { id: "restore", label: "Restore and discard", words: ["restore", "discard"] },
  { id: "mv", label: "Move and remove", words: ["git mv", "git rm", "rename", "remove"] },
  { id: "branches", label: "Branches", words: ["branch", "switch", "checkout"] },
  { id: "detached", label: "Detached HEAD", words: ["detached", "checkout"] },
  { id: "merge", label: "Merge", words: ["merge", "fast-forward", "no-ff"] },
  { id: "conflicts", label: "Merge conflicts", words: ["conflict", "marker"] },
  { id: "stash", label: "Stash", words: ["stash"] },
  { id: "reset", label: "Reset", words: ["reset", "soft", "mixed", "hard"] },
  { id: "revert", label: "Revert", words: ["revert"] },
  { id: "remotes", label: "Remotes", words: ["remote", "origin"] },
  { id: "clone", label: "Clone", words: ["clone"] },
  { id: "fetch", label: "Fetch and pull", words: ["fetch", "pull"] },
  { id: "push", label: "Push", words: ["push"] },
  { id: "github", label: "GitHub and pull requests", words: ["pull request", "github", "gh pr"] },
  { id: "tags", label: "Tags and releases", words: ["tag", "release", "annotate"] },
  { id: "rebase", label: "Rebase", words: ["rebase"] },
  { id: "cherry-pick", label: "Cherry-pick", words: ["cherry-pick", "cherry pick"] },
  { id: "bisect", label: "Bisect", words: ["bisect"] },
  { id: "blame", label: "Blame", words: ["blame"] },
  { id: "reflog", label: "Reflog", words: ["reflog"] },
  { id: "hooks", label: "Hooks", words: ["hook", "pre-commit"] },
  { id: "worktrees", label: "Worktrees", words: ["worktree"] },
  { id: "submodules", label: "Submodules", words: ["submodule", "gitmodules"] },
  { id: "config", label: "Config and aliases", words: ["config", "alias", "user.name"] },
  { id: "internals", label: "Git internals", words: ["object", "blob", "tree", "sha", "rev-parse", "count-objects"] },
  { id: "cicd", label: "CI/CD", words: ["release", "tag", "deploy", "pipeline", "hotfix", "ci"] },
  { id: "security", label: "Git security", words: ["secret", "credential", "hook", "token"] },
];

const BEGINNER_TOPICS = new Set(["all", "basics", "areas", "diff", "log", "commit", "gitignore", "restore", "mv"]);

export function topicStretch(band: BandId, topicId: string) {
  if (topicId === "all") return null;
  if (band === "beginner" && !BEGINNER_TOPICS.has(topicId)) {
    return "This topic is larger than Beginner. Scenarios are still graded with commands this level can run. If nothing survives that check, switch to Intermediate or Expert.";
  }
  if (band === "intermediate" && ["bisect", "hooks", "worktrees", "submodules", "internals", "rebase", "cherry-pick"].includes(topicId)) {
    return "This topic is graded more reliably on Advanced or Expert. Intermediate will try a smaller version of the same incident.";
  }
  return null;
}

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
