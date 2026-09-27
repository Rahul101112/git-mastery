import { checkRules } from "./check";
import { walkScript } from "./goals";
import { buildSetup, execute } from "./git/engine";
import { MASTERY } from "./mastery";

function assert(cond: unknown, message: string) {
  if (!cond) throw new Error(message);
}

assert(MASTERY.length === 100, `expected 100 scenarios, got ${MASTERY.length}`);
const ids = new Set(MASTERY.map((lesson) => lesson.id));
assert(ids.size === 100, "duplicate scenario ids");

for (const lesson of MASTERY) {
  if (lesson.goals?.length) {
    const open = walkScript(lesson.setup, [], lesson.goals);
    assert(open.latched === 0, `${lesson.id} is already solved at the start`);
    const solved = walkScript(lesson.setup, lesson.answer.commands, lesson.goals);
    assert(
      solved.failures.length === 0 && solved.latched === lesson.goals.length,
      `${lesson.id} answer failed (${solved.latched}/${lesson.goals.length}): ${solved.failures.join(" | ")}`,
    );
    continue;
  }
  const start = buildSetup(lesson.setup);
  const initial = checkRules(start, [], lesson.rules);
  assert(initial.length > 0, `${lesson.id} is already solved at the start`);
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

console.log(`mastery selftest ok (${MASTERY.length} scenarios)`);
