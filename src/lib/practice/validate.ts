import type { Goal } from "@/lib/curriculum";
import type { Rule } from "@/lib/check";
import { checkRules } from "@/lib/check";
import { buildSetup, type SetupSpec } from "@/lib/git/engine";
import { gradePhase } from "@/lib/goals";
import { topicById, type BandId } from "@/lib/practice/bands";
import type { GeneratedTask } from "@/lib/practice/types";

const STATUSES = new Set(["untracked", "modified", "staged", "deleted", "conflict", "clean"]);
const BANNED = /\b(sudo|curl|wget|ssh|python|node|npm|bash|sh|eval|source|chmod|chown)\b/i;

export interface ValidateContext {
  level: BandId;
  difficulty: number;
  topic: string;
  count: number;
  avoidTitles: string[];
}

export function validateBatch(payload: unknown, context: ValidateContext) {
  const errors: string[] = [];
  const body = asRecord(payload);
  const rawTasks = body && Array.isArray(body.tasks) ? body.tasks : null;
  if (!rawTasks) {
    return { tasks: [] as GeneratedTask[], errors: ["Response must be a JSON object with a tasks array."] };
  }
  const tasks: GeneratedTask[] = [];
  const seen = new Set<string>();
  rawTasks.forEach((raw, index) => {
    const parsed = parseTask(raw, context, index);
    if (typeof parsed === "string") {
      errors.push(parsed);
      return;
    }
    const key = normalize(parsed.title);
    if (seen.has(key) || tooSimilar(parsed.title, [...context.avoidTitles, ...tasks.map((task) => task.title)])) {
      errors.push(`Task ${index + 1} (“${parsed.title}”) repeats an existing scenario.`);
      return;
    }
    const playable = proveTask(parsed);
    if (playable) {
      errors.push(`Task ${index + 1} (“${parsed.title}”): ${playable}`);
      return;
    }
    seen.add(key);
    tasks.push(parsed);
  });
  return { tasks: tasks.slice(0, context.count), errors };
}

export function proveTask(task: GeneratedTask): string | null {
  let repo;
  try {
    repo = buildSetup(task.setup);
  } catch (error) {
    return error instanceof Error ? error.message : "The starting repository could not be created.";
  }
  const first = checkRules(repo, [], task.goals[0].rules);
  if (first.length === 0) return "The first goal is already true before the learner does anything.";
  const graded = gradePhase(repo, task.answer.commands, task.goals);
  if (graded.latched < task.goals.length) {
    const why = graded.failures[0] ?? "the remaining goals never became true";
    return `The reference solution stops at ${graded.latched}/${task.goals.length}. ${why}`;
  }
  return null;
}

function parseTask(raw: unknown, context: ValidateContext, index: number): GeneratedTask | string {
  const task = asRecord(raw);
  const label = `Task ${index + 1}`;
  if (!task) return `${label} is not an object.`;
  const title = cleanText(task.title, 12, 90);
  if (!title) return `${label} needs a specific title (12–90 characters).`;
  if (/^(create|make|run|use)\b/i.test(title) && title.length < 28) return `${label} title is a command exercise, not a situation.`;
  const scenario = cleanText(task.scenario, 80, 900);
  if (!scenario) return `${label} scenario must be a real situation (at least 80 characters).`;
  const objective = cleanText(task.objective, 20, 400);
  if (!objective) return `${label} needs an objective.`;
  const category = cleanText(task.category, 3, 48) ?? "Team workflow";
  const concepts = stringList(task.concepts, 1, 6, 40);
  if (!concepts) return `${label} needs 1–6 concepts.`;
  const criteria = stringList(task.successCriteria, 1, 6, 180) ?? [];
  const steps = stringList(task.steps ?? task.tasks, 1, 6, 180);
  const setup = parseSetup(task.setup);
  if (typeof setup === "string") return `${label} setup: ${setup}`;
  const goals = parseGoals(task.goals);
  if (typeof goals === "string") return `${label} goals: ${goals}`;
  const answer = parseAnswer(task.answer);
  if (typeof answer === "string") return `${label} answer: ${answer}`;
  const leaks = [scenario, objective, ...criteria, ...(steps ?? []), ...goals.map((goal) => goal.label)].filter((text) =>
    leaksCommand(text, answer.commands),
  );
  if (leaks.length) return `${label} reveals the exact commands in the story. Describe the situation, not the recipe.`;
  const hints = (stringList(task.hints, 1, 4, 180) ?? ["Compare git status with git log before you change history."]).filter(
    (hint) => !leaksCommand(hint, answer.commands),
  );
  const prBranch = typeof task.prBranch === "string" && safeName(task.prBranch) ? task.prBranch : undefined;
  const topic = topicById(context.topic).id;
  return {
    id: `gen-${context.level}-${index}-${Math.random().toString(36).slice(2, 8)}`,
    title,
    level: context.level,
    difficulty: context.difficulty,
    category,
    topic: topic === "all" ? context.topic : topic,
    scenario,
    objective,
    concepts,
    hints: hints.length ? hints : ["Inspect the graph and git status, then decide which area you need to change."],
    successCriteria: criteria.length ? criteria : goals.map((goal) => goal.label),
    steps: steps ?? goals.map((goal) => goal.label),
    setup,
    goals,
    answer,
    prBranch,
  };
}

function parseSetup(value: unknown): SetupSpec | string {
  const setup = asRecord(value);
  if (!setup) return "setup must be an object with commands.";
  const commands = parseCommands(setup.commands ?? [], "commands", 28, true);
  if (typeof commands === "string") return commands;
  const spec: SetupSpec = { commands };
  if (setup.remote !== undefined && setup.remote !== null) {
    const remote = asRecord(setup.remote);
    if (!remote) return "remote must be an object.";
    const remoteCommands = parseCommands(remote.commands, "remote.commands", 28, false);
    if (typeof remoteCommands === "string") return remoteCommands;
    const name = typeof remote.name === "string" ? remote.name : "origin";
    const url = typeof remote.url === "string" ? remote.url : "/remotes/origin.git";
    if (!safeName(name) || !url.startsWith("/remotes/") || /\s/.test(url)) return "remote name or url is invalid.";
    spec.remote = { name, url, commands: remoteCommands, track: remote.track !== false };
  }
  if (setup.catalog !== undefined && setup.catalog !== null) {
    const catalog = asRecord(setup.catalog);
    if (!catalog) return "catalog must be an object.";
    const catalogCommands = parseCommands(catalog.commands, "catalog.commands", 28, false);
    if (typeof catalogCommands === "string") return catalogCommands;
    const url = typeof catalog.url === "string" ? catalog.url : "";
    if (!url.startsWith("/remotes/") || /\s/.test(url)) return "catalog url must look like /remotes/origin.git.";
    spec.catalog = { url, commands: catalogCommands };
  }
  if (!commands.length && !spec.catalog) return "commands are empty and there is no catalog to clone.";
  return spec;
}

function parseCommands(value: unknown, label: string, max: number, allowEmpty: boolean): string[] | string {
  if (!Array.isArray(value)) return `${label} must be an array.`;
  if (value.length > max) return `${label} has too many commands.`;
  if (!allowEmpty && value.length === 0) return `${label} is empty.`;
  const commands: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") return `${label} must contain strings.`;
    const command = item.trim().replace(/\r?\n/g, "\\n");
    if (!command || command.length > 220) return `${label} has an empty or huge command.`;
    if (BANNED.test(command) || command.includes("`") || command.includes("$(")) return `${label} uses a command the sandbox cannot run.`;
    commands.push(command);
  }
  return commands;
}

function parseGoals(value: unknown): Goal[] | string {
  if (!Array.isArray(value) || value.length < 2 || value.length > 5) return "need 2–5 goals.";
  const goals: Goal[] = [];
  for (const item of value) {
    const goal = asRecord(item);
    if (!goal) return "a goal is not an object.";
    const label = cleanText(goal.label, 8, 180);
    if (!label) return "a goal label is missing.";
    if (!Array.isArray(goal.rules) || goal.rules.length === 0 || goal.rules.length > 6) return `“${label}” needs 1–6 rules.`;
    const rules: Rule[] = [];
    for (const rule of goal.rules) {
      const parsed = parseRule(rule);
      if (typeof parsed === "string") return `${label}: ${parsed}`;
      rules.push(parsed);
    }
    goals.push({ label, rules });
  }
  return goals;
}

function parseAnswer(value: unknown): GeneratedTask["answer"] | string {
  const answer = asRecord(value);
  if (!answer) return "answer is missing.";
  const commands = parseCommands(answer.commands, "answer.commands", 16, false);
  if (typeof commands === "string") return commands;
  const explanation = cleanText(answer.explanation, 8, 400) ?? "The repository now matches the objective.";
  return { commands, explanation };
}

function parseRule(value: unknown): Rule | string {
  const rule = asRecord(value);
  if (!rule || typeof rule.type !== "string") return "rule.type is missing.";
  const type = rule.type;
  switch (type) {
    case "initialized":
    case "clean":
    case "not_merging":
    case "merging":
    case "not_rebasing":
      return { type };
    case "branch":
    case "no_branch":
    case "head":
    case "tag":
    case "tag_exists":
      return typeof rule.name === "string" && safeName(rule.name) ? { type, name: rule.name } : "branch or tag name is invalid.";
    case "file_exists":
    case "file_absent":
    case "head_absent":
      return safePath(rule.path) ? { type, path: String(rule.path) } : "path is invalid.";
    case "file_equals":
    case "head_equals":
      return safePath(rule.path) && typeof rule.text === "string" && rule.text.length <= 200
        ? { type, path: String(rule.path), text: rule.text }
        : "file comparison is invalid.";
    case "head_contains":
    case "head_lacks":
    case "work_contains": {
      const text = typeof rule.text === "string" ? rule.text : "";
      if (type === "head_contains" && safeName(rule.ref) && safePath(rule.path) && text.length > 0 && text.length <= 120) {
        return { type: "ref_contains", ref: String(rule.ref), path: String(rule.path), text };
      }
      if (safePath(rule.path) && text.length > 0 && text.length <= 120) {
        return { type, path: String(rule.path), text };
      }
      return `${type} needs path and text. Use ref_contains to read another branch, or message / head_message / log_has for a commit message.`;
    }
    case "status": {
      const status = normalizeStatus(rule.status);
      return safePath(rule.path) && status
        ? { type, path: String(rule.path), status }
        : "status needs a path and one of: untracked, modified, staged, deleted, conflict, clean.";
    }
    case "commits":
    case "commits_at_least":
    case "parents":
    case "stash_at_least":
    case "stash_count":
    case "head_lines_at_least":
    case "work_lines_at_least": {
      const count = rule.count;
      if (typeof count !== "number" || !Number.isInteger(count) || count < 0 || count > 40) return "count is invalid.";
      if (type === "head_lines_at_least" || type === "work_lines_at_least") {
        return safePath(rule.path) ? { type, path: String(rule.path), count } : "path is invalid.";
      }
      return { type, count };
    }
    case "message":
    case "log_has":
    case "no_message":
    case "head_message":
    case "config_name":
      return typeof rule.text === "string" && rule.text.trim().length > 0 && rule.text.length <= 80
        ? { type, text: rule.text.trim() }
        : "text check is invalid.";
    case "remote":
    case "remote_absent":
      return typeof rule.name === "string" && safeName(rule.name) ? { type, name: rule.name } : "remote name is invalid.";
    case "diverged":
      return safeName(rule.a) && safeName(rule.b) ? { type, a: String(rule.a), b: String(rule.b) } : "diverged refs are invalid.";
    case "ref_contains":
    case "ref_lacks":
      return safeName(rule.ref) && safePath(rule.path) && typeof rule.text === "string" && rule.text.length > 0 && rule.text.length <= 120
        ? { type, ref: String(rule.ref), path: String(rule.path), text: rule.text }
        : "ref content check is invalid.";
    case "remote_matches_head":
    case "remote_matches_branch":
    case "tracking_matches_remote":
    case "remote_no_branch":
      return safeName(rule.remote) && safeName(rule.branch)
        ? { type, remote: String(rule.remote), branch: String(rule.branch) }
        : "remote branch check is invalid.";
    case "remote_file_contains":
      return safeName(rule.remote) && safeName(rule.branch) && safePath(rule.path) && typeof rule.text === "string" && rule.text.length <= 120
        ? { type, remote: String(rule.remote), branch: String(rule.branch), path: String(rule.path), text: rule.text }
        : "remote file check is invalid.";
    case "ran":
      return typeof rule.pattern === "string" && rule.pattern.length >= 4 && rule.pattern.length <= 80 && /git|gh/.test(rule.pattern) && safeRegex(rule.pattern)
        ? { type, pattern: rule.pattern }
        : "ran pattern must be a short git or gh expression.";
    case "hook":
    case "alias":
      return typeof rule.name === "string" && safeName(rule.name) ? { type, name: rule.name } : "hook or alias name is invalid.";
    case "worktree":
    case "submodule":
      return safePath(rule.path) ? { type, path: String(rule.path) } : "path is invalid.";
    case "tag_on_remote":
      return safeName(rule.remote) && safeName(rule.name)
        ? { type, remote: String(rule.remote), name: String(rule.name) }
        : "tag remote check is invalid.";
    default:
      return `unsupported rule type ${type}.`;
  }
}

function normalizeStatus(value: unknown) {
  if (typeof value !== "string") return null;
  const aliases: Record<string, string> = {
    untracked: "untracked",
    modified: "modified",
    unstaged: "modified",
    dirty: "modified",
    changed: "modified",
    staged: "staged",
    added: "staged",
    new: "staged",
    deleted: "deleted",
    conflict: "conflict",
    clean: "clean",
    unchanged: "clean",
  };
  const status = aliases[value.toLowerCase()];
  return status && STATUSES.has(status) ? status : null;
}

function leaksCommand(text: string, commands: string[]) {
  const hay = text.toLowerCase();
  return commands.some((command) => command.length > 10 && hay.includes(command.toLowerCase()));
}

function tooSimilar(title: string, avoid: string[]) {
  const words = significant(title);
  const normal = normalize(title);
  return avoid.some((other) => {
    if (normalize(other) === normal) return true;
    const theirs = significant(other);
    if (!words.length || !theirs.length) return false;
    const overlap = words.filter((word) => theirs.includes(word)).length;
    return overlap / Math.max(words.length, theirs.length) >= 0.72;
  });
}

function significant(title: string) {
  const stop = new Set(["a", "the", "and", "with", "from", "into", "your", "you", "for", "that", "this", "without"]);
  return normalize(title)
    .split(" ")
    .filter((word) => word.length > 3 && !stop.has(word));
}

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function cleanText(value: unknown, min: number, max: number) {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length < min || text.length > max) return null;
  return text;
}

function stringList(value: unknown, min: number, max: number, itemMax: number) {
  if (!Array.isArray(value)) return null;
  const items = value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.replace(/\s+/g, " ").trim())
    .filter((item) => item.length > 0 && item.length <= itemMax);
  if (items.length < min || items.length > max) return null;
  return items;
}

function safeName(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9._/-]+$/.test(value) && value.length <= 80 && !value.includes("..");
}

function safePath(value: unknown): value is string {
  return safeName(value) && !value.startsWith("/") && value !== ".git" && !value.startsWith(".git/");
}

function safeRegex(pattern: string) {
  try {
    RegExp(pattern, "i");
    return true;
  } catch {
    return false;
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}
