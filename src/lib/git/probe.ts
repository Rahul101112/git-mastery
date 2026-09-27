import { buildSetup, execute, snapshot } from "./engine";
import { checkRules } from "../check";

function run(commands: string[], setup: string[] = []) {
  let repo = buildSetup({ commands: setup });
  const history: string[] = [];
  for (const command of commands) {
    const result = execute(repo, command);
    repo = result.repo;
    history.push(command);
    console.log(">", command, result.code, (result.stderr || result.stdout).slice(0, 180).replace(/\n/g, " | "));
  }
  return { repo, history, snap: snapshot(repo) };
}

const rebase = run(
  [
    "git rebase main",
    "printf 'resolved\\n' > app.txt",
    "git add app.txt",
    "git rebase --continue",
  ],
  [
    "git init",
    "printf 'base\\n' > app.txt",
    "git add app.txt",
    'git commit -m "base"',
    "printf 'main\\n' > app.txt",
    "git add app.txt",
    'git commit -m "main"',
    "git switch -c feature HEAD~1",
    "printf 'feature\\n' > app.txt",
    "git add app.txt",
    'git commit -m "feature"',
  ],
);
console.log("rebase head", rebase.snap.branch, rebase.snap.commits.map((c) => c.message), rebase.repo.files["app.txt"], "rebasing", rebase.repo.rebase);

const messy = run(
  [
    "git rebase -i HEAD~4",
    "git rebase set 2 fixup",
    "git rebase set 3 fixup",
    "git rebase set 4 fixup",
    "git rebase --continue",
  ],
  [
    "git init",
    "printf '0\\n' > login.txt",
    "git add login.txt",
    'git commit -m "start"',
    "printf '1\\n' > login.txt",
    "git add login.txt",
    'git commit -m "add login"',
    "printf '12\\n' > login.txt",
    "git add login.txt",
    'git commit -m "fix login"',
    "printf '123\\n' > login.txt",
    "git add login.txt",
    'git commit -m "fix typo"',
    "printf '1234\\n' > login.txt",
    "git add login.txt",
    'git commit -m "final login fix"',
  ],
);
console.log("squash", messy.snap.commits.map((c) => c.message), messy.repo.files["login.txt"], messy.snap.commits.length);

const bug: string[] = ["git init"];
for (let i = 1; i <= 8; i++) {
  bug.push(`printf '${i >= 5 ? "BUG" : "ok"} ${i}\\n' > app.txt`, "git add app.txt", `git commit -m "${i === 5 ? "break the build" : `Change ${i}`}"`);
}
const bisect = run(
  ["git bisect start", "git bisect bad", "git bisect good HEAD~7", "git bisect run ! grep -q BUG app.txt"],
  bug,
);
console.log("bisect", bisect.snap.commits.find((c) => c.sha === bisect.snap.headSha)?.message, bisect.repo.files["app.txt"]);

const picked = run(
  ["git switch main", "git cherry-pick feature"],
  [
    "git init",
    "printf 'base\\n' > README.md",
    "git add README.md",
    'git commit -m "base"',
    "git switch -c feature",
    "printf 'ui\\n' > ui.txt",
    "git add ui.txt",
    'git commit -m "wip ui"',
    "printf 'fixed\\n' > fix.txt",
    "git add fix.txt",
    'git commit -m "Fix crash"',
  ],
);
console.log("pick", picked.snap.branch, "ui.txt" in picked.repo.files, picked.repo.files);
console.log("files", picked.repo.files);

const onto = run(
  ["git rebase --onto main feature/login feature/extra"],
  [
    "git init",
    "printf 'base\\n' > README.md",
    "git add README.md",
    'git commit -m "base"',
    "git switch -c feature/login",
    "printf 'login\\n' > login.txt",
    "git add login.txt",
    'git commit -m "Add login"',
    "git switch -c feature/extra",
    "printf 'extra\\n' > extra.txt",
    "git add extra.txt",
    'git commit -m "Add extra"',
  ],
);
console.log("onto", onto.snap.branch, onto.repo.files, onto.repo.rebase);

console.log("rules", checkRules(rebase.repo, rebase.history, [{ type: "not_rebasing" }, { type: "head", name: "feature" }]));
