import { bandById, difficultyWord, topicById, type BandId } from "@/lib/practice/bands";

const CEILING: Record<BandId, string> = {
  beginner:
    "Allowed commands only: git init, status, add, commit, log, show, diff, restore, branch, switch, checkout. Files via printf, touch, mkdir, rm. No merge, rebase, reset, stash, remote, tag, cherry-pick, or bisect.",
  intermediate:
    "Allowed: beginner commands plus git merge (including a conflict the learner starts), restore, reset (--soft, --mixed, --hard), revert, stash, tag, branch -d. No rebase, cherry-pick, bisect, or push.",
  advanced:
    "Allowed: intermediate commands plus remote, fetch, pull, push, gh pr merge, rebase (not -i), cherry-pick, reflog. You may attach setup.remote. No bisect, hooks, worktrees, or submodules unless the topic requires a light introduction the answer can finish.",
  expert:
    "Allowed: the full sandbox, including reflog recovery, bisect, rebase, cherry-pick, hooks, worktrees, submodules, and remotes. Still no interactive rebase editor, no force push, no commands outside the sandbox.",
};

const DEPTH: Record<string, string> = {
  Easy: "One primary concept. Setup is a new repo or one commit plus a dirty file. Exactly 2 goals. The complication is realistic but local.",
  Medium: "Two or three related concepts. Setup has 2–4 commits and maybe one extra branch. Exactly 3 goals. Include one realistic snag (a file that must stay unstaged, a commit that should remain, or a branch that must not move).",
  Hard: "Several dependent operations. Setup already contains the mess: diverged branches, a bad commit, or a remote that is ahead. 3 or 4 goals. The learner has to investigate before changing history.",
  Expert:
    "A production constraint with more than one defensible fix. 4 goals. Grade the resulting repository, not a single memorized flag. Say what must not be destroyed.",
};

export function buildPrompt(input: {
  level: BandId;
  difficulty: number;
  topic: string;
  count: number;
  avoidTitles: string[];
  regenerate: boolean;
  repair?: string;
}) {
  const band = bandById(input.level);
  const topic = topicById(input.topic);
  const word = difficultyWord(input.difficulty);
  const avoid = input.avoidTitles.slice(0, 40);
  const repair = input.repair ? `\nThe previous draft failed validation. Fix every issue and return a full new set. Do not repeat the broken titles.\n${input.repair.slice(0, 1800)}\n` : "";
  const salt = input.regenerate ? `Variation salt ${Date.now().toString(36)}. The situations must be visibly different from a typical first draft.` : "";

  return `ROLE
You are a staff engineer writing hands-on Git practice for people who already have a terminal. You never teach by asking for a definition.

OBJECTIVE
Write ${input.count} realistic scenarios a developer or DevOps engineer could actually face.
LEVEL ${band.title}. This is a hard ceiling.
${CEILING[input.level]}
DIFFICULTY ${input.difficulty}/10 (${word}).
${DEPTH[word]}
TOPIC ${topic.id === "all" ? "Vary topics that fit the level. Do not spend the whole set on git init." : topic.label + ". Every scenario must turn on this topic, using only commands allowed at the level. If the topic is beyond the level, stage the same workplace incident and solve it with the allowed commands."}
If the topic is CI/CD, security, GitHub, hooks, worktrees, or submodules, do not invent a pipeline runner, browser, or server. Grade a repository state this sandbox can actually check: a release tag, a rejected token in a file, a pull-request branch, a hook file, a linked worktree, or a submodule path.
NUMBER OF TASKS ${input.count}. Keep every task short enough to validate. Prefer 2 goals on Easy and 3 otherwise.
${salt}
${repair}
AVOID these existing titles and any close paraphrase:
${avoid.length ? avoid.map((title) => `- ${title}`).join("\n") : "- (none)"}

REQUIRED
- Every task is a workplace incident: who is involved, what is at stake, what must not be lost. Name a product (clinic roster, warehouse scanner, newsroom CMS, firmware lab, classroom portal, payments ledger, game build, podcast host). Do not default to a generic todo app.
- Do not say which command to run in title, scenario, objective, steps, successCriteria, goal labels, or hints.
- Hints point at a place to look ("previous positions of HEAD", "the other branch already has the hotfix") and never paste a command line.
- setup.commands are the starting repository and must all succeed. Do not stop in the middle of a conflict, rebase, or bisect. Leave the learner to start that operation.
- One command per array entry. Inside JSON, a newline in file contents is the two characters backslash and n, written as \\\\n. Do not put a raw line break inside a command string.
- The first goal must be false on the fresh setup. Do not check a branch or file that setup already created unless the answer changes it.
- Every goal must become true, in order, when answer.commands run. Do not add a leftover-file goal the answer never creates. No cd. No second repository. git commit --allow-empty is allowed.
- commits_at_least counts every commit in the repository, not just the current branch. head_contains reads a file at the current HEAD and needs path plus text. Checking a commit message uses message, head_message, or log_has with a "text" phrase of 4–60 characters that also appears inside the matching answer commit. Checking a file on another branch uses ref_contains with ref set to that branch name.
- status is only untracked, modified, staged, deleted, conflict, or clean. Put that word in the "status" field, with "path". Example: {"type":"status","path":"notes.md","status":"untracked"}.
- A message rule looks like {"type":"log_has","text":"triage notes"}. Never put a full sentence in text. Never use "value" for the status.
- Prefer head_contains, status, branch, head, clean, commits_at_least, stash_at_least, tag, log_has, diverged, remote_matches_head, ref_contains. Use "ran" only when the state cannot express the action (bisect, reflog).
- status values: untracked, modified, staged, deleted, conflict.
- For a remote that already exists, add setup.remote = { "name":"origin", "url":"/remotes/origin.git", "commands":["git init", ...], "track": true }. Those commands build a separate repository. Do not also git remote add origin.
- For a clone exercise, use setup.catalog with the same url and leave setup.commands empty.
- No force push, no rebase -i, no sudo, no pipes to other programs, no cd, no bash, no npm.
- Expert shape that validates: setup creates main plus one other branch, the goal reads the file on the current branch after the answer, and the answer is a short git command. Example goal {"type":"head_contains","path":"app.txt","text":"fix"}. Example answer ["git cherry-pick hotfix"]. Do not copy the product or the branch names.

RETURN JSON ONLY, matching this shape. The sketch is not a real task. Do not copy it. Do not emit a goal that is already true.
{"tasks":[{
  "title": "Keep the checkout hotfix while landing payments",
  "category": "Production hotfix",
  "scenario": "Two or three sentences naming the product, the people, and what is at risk.",
  "objective": "What must be true when they stop, without naming the command.",
  "concepts": ["merge", "branch"],
  "hints": ["The hotfix commit has to stay reachable from main."],
  "successCriteria": ["main contains both the hotfix and the payment note."],
  "steps": ["See how the two lines of work split.", "Integrate them without dropping the hotfix."],
  "setup": {"commands": ["git init", "printf 'v1' > README.md", "git add README.md", "git commit -m \\"Initial\\""]},
  "goals": [{"label": "What just became true in the repository.", "rules": [{"type": "commits_at_least", "count": 2}]}],
  "answer": {"commands": ["printf 'note' > NOTES.md", "git add NOTES.md", "git commit -m \\"Add the note\\""], "explanation": "Why this repository state is the one the team needed."}
}]}`;
}
