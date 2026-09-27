import { checkRules } from "./check";
import { LESSONS } from "./curriculum";
import { walkScript } from "./goals";
import { LABS } from "./lab";
import { buildSetup, execute } from "./git/engine";

function assert(cond: unknown, message: string) {
  if (!cond) throw new Error(message);
}

for (const lesson of LESSONS) {
  const start = buildSetup(lesson.setup);
  if (lesson.kind === "quiz") continue;
  const initial = checkRules(start, [], lesson.rules);
  assert(initial.length > 0, `${lesson.id} is already solved at the start: ${initial.join(" | ")}`);
  let repo = start;
  const history: string[] = [];
  for (const command of lesson.answer.commands) {
    const result = execute(repo, command);
    history.push(command);
    repo = result.repo;
  }
  const after = checkRules(repo, history, lesson.rules);
  assert(after.length === 0, `${lesson.id} answer failed: ${after.join(" | ")}`);
}

for (const lab of LABS) {
  assert(lab.goals && lab.goals.length > 0, `${lab.id} needs goals`);
  const start = buildSetup(lab.setup);
  const open = walkScript(lab.setup, [], lab.goals!);
  assert(open.latched === 0, `${lab.id} is already solved at the start`);
  const solved = walkScript(lab.setup, lab.answer.commands, lab.goals!);
  assert(
    solved.failures.length === 0 && solved.latched === lab.goals!.length,
    `${lab.id} answer failed (${solved.latched}/${lab.goals!.length}): ${solved.failures.join(" | ")}`,
  );
  assert(start.initialized === buildSetup(lab.setup).initialized, "setup stable");
}

console.log(`curriculum selftest ok (${LESSONS.length} lessons, ${LABS.length} labs)`);

