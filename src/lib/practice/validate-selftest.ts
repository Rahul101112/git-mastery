import assert from "node:assert/strict";
import { validateBatch, proveTask } from "./validate.ts";
import type { GeneratedTask } from "./types.ts";

const good = {
  tasks: [
    {
      title: "Ship the homepage without the unfinished pricing copy",
      category: "Feature development",
      scenario:
        "You just joined a studio shipping a marketing site for a neighborhood clinic. A teammate left two edited files after design review: the homepage headline is approved, and the pricing page still has rates sales has not signed off. History already has the first commit. Standup needs the homepage saved, and the pricing draft has to stay only on your machine.",
      objective: "Record the approved homepage and leave the pricing draft uncommitted.",
      concepts: ["git add", "git commit", "git status"],
      hints: ["Status names the files that differ from the last snapshot.", "One path can be staged while the other stays a local edit."],
      successCriteria: ["The latest snapshot contains the approved headline.", "The pricing draft is still an unstaged edit."],
      steps: ["See which files changed.", "Stage only the homepage.", "Save that snapshot."],
      setup: {
        commands: [
          "git init",
          "printf 'home\\n' > index.html",
          "printf 'old rates\\n' > pricing.html",
          "git add .",
          'git commit -m "Initial site"',
          "printf 'approved headline\\n' > index.html",
          "printf 'draft rates\\n' > pricing.html",
        ],
      },
      goals: [
        {
          label: "Stage only the homepage.",
          rules: [
            { type: "status", path: "index.html", status: "staged" },
            { type: "status", path: "pricing.html", status: "modified" },
          ],
        },
        {
          label: "Save the homepage. The message mentions homepage. Leave pricing unstaged.",
          rules: [
            { type: "head_contains", path: "index.html", text: "approved headline" },
            { type: "message", text: "homepage" },
            { type: "status", path: "pricing.html", status: "modified" },
          ],
        },
      ],
      answer: {
        commands: ["git add index.html", 'git commit -m "Publish homepage headline"'],
        explanation: "Only the homepage was staged, so the pricing draft stayed out of history.",
      },
    },
  ],
};

const validated = validateBatch(good, {
  level: "beginner",
  difficulty: 2,
  topic: "basics",
  count: 3,
  avoidTitles: ["Create your first repository"],
});
assert.equal(validated.errors.length, 0, validated.errors.join("\n"));
assert.equal(validated.tasks.length, 1);
assert.equal(proveTask(validated.tasks[0]), null);

const broken = structuredClone(good) as { tasks: { answer: { commands: string[] } }[] };
broken.tasks[0].answer.commands = ["git status"];
const rejected = validateBatch(broken, {
  level: "beginner",
  difficulty: 2,
  topic: "basics",
  count: 3,
  avoidTitles: [],
});
assert.equal(rejected.tasks.length, 0);
assert.ok(rejected.errors.length > 0);

const copied: GeneratedTask = validated.tasks[0];
assert.equal(copied.level, "beginner");
assert.ok(copied.id.startsWith("gen-beginner-"));
const sloppy = structuredClone(good) as {
  tasks: { goals: { rules: Record<string, unknown>[] }[] }[];
};
sloppy.tasks[0].goals[1].rules = [
  { type: "head_contains", path: "index.html", text: "approved headline" },
  { type: "log_has", message: "Publish homepage headline for the clinic after design review this morning" },
  { type: "status", path: "pricing.html", value: "modified" },
  { type: "commits_at_least", count: "2" },
  { type: "head", branch: "main" },
];
const forgiven = validateBatch(sloppy, {
  level: "beginner",
  difficulty: 2,
  topic: "basics",
  count: 3,
  avoidTitles: [],
});
assert.equal(forgiven.errors.length, 0, forgiven.errors.join("\n"));
assert.equal(forgiven.tasks.length, 1);
const messageRule = forgiven.tasks[0].goals[1].rules.find((rule) => rule.type === "log_has");
assert.equal(messageRule && "text" in messageRule ? messageRule.text : "", "Publish homepage headline");
assert.equal(proveTask(forgiven.tasks[0]), null);

const extra = structuredClone(good) as { tasks: { goals: { label: string; rules: Record<string, unknown>[] }[] }[] };
extra.tasks[0].goals.push({
  label: "A scratch file stays untracked.",
  rules: [{ type: "status", path: "scratch.md", status: "untracked" }],
});
const kept = validateBatch(extra, {
  level: "beginner",
  difficulty: 2,
  topic: "basics",
  count: 3,
  avoidTitles: [],
});
assert.equal(kept.errors.length, 0, kept.errors.join("\n"));
assert.equal(kept.tasks[0]?.goals.length, 2);

const leading = structuredClone(good) as { tasks: { goals: { label: string; rules: Record<string, unknown>[] }[] }[] };
leading.tasks[0].goals.unshift({
  label: "The repository already exists.",
  rules: [{ type: "initialized" }],
});
const dropped = validateBatch(leading, {
  level: "beginner",
  difficulty: 2,
  topic: "basics",
  count: 3,
  avoidTitles: [],
});
assert.equal(dropped.errors.length, 0, dropped.errors.join("\n"));
assert.equal(dropped.tasks[0]?.goals[0]?.label, "Stage only the homepage.");

console.log("practice validate selftest ok");
