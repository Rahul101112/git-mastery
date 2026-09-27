import { buildSetup, execute, snapshot } from "./engine";

function assert(cond: unknown, message: string) {
  if (!cond) throw new Error(message);
}

function run(setup: string[]) {
  return buildSetup({ commands: setup });
}

const init = run(["git init", "printf 'hello\\n' > hello.txt", "git add hello.txt", "git commit -m \"Initial commit\""]);
const snap = snapshot(init);
assert(snap.clean, "expected clean after commit");
assert(snap.commits.length === 1, "expected 1 commit");
assert(snap.branch === "main", "expected main");
assert(snap.files.some((f) => f.path === "hello.txt" && f.status === "clean"), "hello should be clean");

const branched = run([
  "git init",
  "printf 'a\\n' > app.txt",
  "git add app.txt",
  "git commit -m \"base\"",
  "git switch -c feature/login",
  "printf 'login\\n' > app.txt",
  "git add app.txt",
  "git commit -m \"login\"",
]);
const bsnap = snapshot(branched);
assert(bsnap.branch === "feature/login", "should be on feature");
assert(bsnap.commits.length === 2, "two commits");

const ff = execute(branched, "git switch main && git merge feature/login");
assert(ff.code === 0, ff.stderr);
assert(snapshot(ff.repo).headSha === snapshot(branched).headSha, "fast-forward should land on feature commit");
assert(snapshot(ff.repo).commits.length === 2, "ff should not add a commit");

const conflict = run([
  "git init",
  "printf 'title\\n' > app.txt",
  "git add app.txt",
  "git commit -m \"base\"",
  "git switch -c feature",
  "printf 'title\\nfeature line\\n' > app.txt",
  "git add app.txt",
  "git commit -m \"feature\"",
  "git switch main",
  "printf 'title\\nmain line\\n' > app.txt",
  "git add app.txt",
  "git commit -m \"main\"",
]);
const merged = execute(conflict, "git merge feature");
assert(merged.code === 1, "conflict should fail the command");
assert(snapshot(merged.repo).conflicted.includes("app.txt"), "app.txt conflicted");
assert(merged.repo.files["app.txt"].includes("<<<<<<<"), "markers present");
const fixed = execute(merged.repo, "printf 'title\\nmain line\\nfeature line\\n' > app.txt && git add app.txt && git commit -m \"Merge branch 'feature'\"");
assert(fixed.code === 0, fixed.stderr);
assert(snapshot(fixed.repo).commits[0] ? true : false, "has commits");
const head = snapshot(fixed.repo).commits.find((c) => c.sha === snapshot(fixed.repo).headSha);
assert(head && head.parents.length === 2, `merge commit parents ${head?.parents.length}`);

const reset = run([
  "git init",
  "printf 'one\\n' > notes.txt",
  "git add notes.txt",
  "git commit -m \"first\"",
  "printf 'two\\n' > notes.txt",
  "git add notes.txt",
  "git commit -m \"oops\"",
]);
const mixed = execute(reset, "git reset HEAD~1");
assert(mixed.code === 0, mixed.stderr);
const ms = snapshot(mixed.repo);
assert(ms.commits.length === 1, `reset commit count ${ms.commits.length}`);
assert(mixed.repo.files["notes.txt"] === "two\n", "worktree kept");
assert(ms.changes.some((c) => c.path === "notes.txt" && c.work === "M"), "unstaged after mixed reset");

const revert = run([
  "git init",
  "printf 'good\\n' > banner.txt",
  "git add banner.txt",
  "git commit -m \"good\"",
  "printf 'bad\\n' > banner.txt",
  "git add banner.txt",
  "git commit -m \"bad\"",
]);
const reverted = execute(revert, "git revert HEAD");
assert(reverted.code === 0, reverted.stderr);
assert(reverted.repo.files["banner.txt"] === "good\n", "reverted content");
assert(snapshot(reverted.repo).commits.length === 3, "revert keeps history");

const stashed = execute(
  run(["git init", "printf 'base\\n' > app.txt", "git add app.txt", "git commit -m \"base\"", "printf 'base\\nwip\\n' > app.txt"]),
  "git stash",
);
assert(stashed.code === 0, stashed.stderr);
assert(snapshot(stashed.repo).clean, "clean after stash");
assert(stashed.repo.stash.length === 1, "stash saved");
const popped = execute(stashed.repo, "git stash pop");
assert(popped.code === 0, popped.stderr);
assert(popped.repo.files["app.txt"].includes("wip"), "stash restored");

const pushed = buildSetup({
  commands: ["git init", "printf 'v1\\n' > README.md", "git add README.md", "git commit -m \"Initial\""],
  remote: { name: "origin", url: "/remotes/origin.git", commands: ["git init"], track: false },
});
const push = execute(pushed, "git push -u origin main");
assert(push.code === 0, push.stderr);
assert(push.repo.remotes.origin.refs["refs/heads/main"] === snapshot(push.repo).headSha, "remote moved");

const pull = buildSetup({
  commands: ["git init", "printf 'a\\n' > README.md", "git add README.md", "git commit -m \"A\""],
  remote: {
    name: "origin",
    url: "/remotes/origin.git",
    commands: ["git init", "printf 'a\\n' > README.md", "git add README.md", "git commit -m \"A\"", "printf 'b\\n' > README.md", "git add README.md", "git commit -m \"B\""],
    track: true,
  },
});
const pulled = execute(pull, "git pull");
assert(pulled.code === 0, pulled.stderr + pulled.stdout);
assert(pulled.repo.files["README.md"] === "b\n", `pull content ${JSON.stringify(pulled.repo.files["README.md"])}`);

const deny = execute(init, "curl https://example.com");
assert(deny.code !== 0, "curl should fail");
const escape = execute(init, "cat ../etc/passwd");
assert(escape.code !== 0, "escape should fail");

console.log("git engine selftest ok");
