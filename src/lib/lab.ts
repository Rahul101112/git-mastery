import type { Lesson } from "@/lib/curriculum";
import type { SetupSpec } from "@/lib/git/engine";

export interface LabWorld {
  id: string;
  index: number;
  title: string;
  blurb: string;
}

export const LAB_WORLDS: LabWorld[] = [
  { id: "basics", index: 1, title: "Basics", blurb: "Init, diff, restore, and the staging area." },
  { id: "branches", index: 2, title: "Branches", blurb: "Feature branches, fast-forward, and a real conflict." },
  { id: "history", index: 3, title: "History", blurb: "Log, show, and the three kinds of reset." },
  { id: "remotes", index: 4, title: "Remotes", blurb: "A simulated origin: push, pull request, pull." },
  { id: "capstone", index: 5, title: "Capstone", blurb: "Ship a small site, then resolve a conflict you created." },
  { id: "expert", index: 6, title: "Expert", blurb: "Stash, revert, and bring a commit back from the reflog." },
];

const home: SetupSpec = {
  commands: ["git init", "printf 'home\\n' > index.html", "git add index.html", 'git commit -m "Home"'],
};

const three: SetupSpec = {
  commands: [
    "git init",
    "printf 'A\\n' > a.txt",
    "git add a.txt",
    'git commit -m "Commit 1"',
    "printf 'B\\n' > b.txt",
    "git add b.txt",
    'git commit -m "Commit 2"',
    "printf 'C\\n' > c.txt",
    "git add c.txt",
    'git commit -m "Commit 3"',
  ],
};

const empty: SetupSpec = { commands: [] };

export const LABS: Lesson[] = [
  {
    id: "lab-init",
    worldId: "basics",
    track: "Basics",
    title: "1 · Initialize a repository",
    minutes: 6,
    xp: 40,
    kind: "command",
    summary: "git init, add, commit, status, and log.",
    concept:
      "git init creates .git. A new file is untracked until git add copies it into the index. git commit writes that index as a snapshot and moves main.\n\nThe message is part of the snapshot. git status and git log only read the repository.",
    prompt: "Create README.md containing the word practice, commit it with a message that includes Initial, then inspect the result.",
    setup: empty,
    rules: [],
    hints: [
      "git init",
      "printf 'practice\\n' > README.md",
      "git add README.md, then git commit -m \"Initial commit\".",
      "After the commit: git status, then git log.",
    ],
    goals: [
      { label: "Initialize the repository.", rules: [{ type: "initialized" }] },
      { label: "Create README.md.", rules: [{ type: "file_exists", path: "README.md" }] },
      { label: "Stage README.md.", rules: [{ type: "status", path: "README.md", status: "staged" }] },
      {
        label: "Commit it. The message must include Initial, and the file must contain practice.",
        rules: [
          { type: "message", text: "Initial" },
          { type: "head_contains", path: "README.md", text: "practice" },
          { type: "clean" },
        ],
      },
      { label: "Check the repository status.", rules: [{ type: "ran", pattern: "^git\\s+status\\b" }] },
      { label: "View the commit history.", rules: [{ type: "ran", pattern: "^git\\s+log\\b" }] },
    ],
    answer: {
      commands: [
        "git init",
        "printf 'practice\\n' > README.md",
        "git add README.md",
        'git commit -m "Initial commit"',
        "git status",
        "git log",
      ],
      explanation: "main was born on that commit. Status is clean because the working tree, index, and HEAD agree.",
    },
  },
  {
    id: "lab-diff",
    worldId: "basics",
    track: "Basics",
    title: "2 · Practice git diff",
    minutes: 7,
    xp: 45,
    kind: "command",
    summary: "Unstaged diff, staged diff, then a second commit.",
    concept:
      "git diff compares the working tree to the index: edits you have not staged.\n\ngit diff --staged compares the index to HEAD: what the next commit would record. Run each one while that difference still exists.",
    prompt: "Commit app.txt as exactly “Git is a version control system.” Then add two more lines, look at both diffs, and commit again.",
    setup: empty,
    rules: [],
    hints: [
      "First snapshot: printf 'Git is a version control system.\\n' > app.txt",
      "Run git diff before git add, while the new lines are unstaged.",
      "After git add, run git diff --staged.",
      "Then commit. History should contain two snapshots.",
    ],
    goals: [
      {
        label: "Commit app.txt with exactly one line: Git is a version control system.",
        rules: [
          { type: "head_equals", path: "app.txt", text: "Git is a version control system.\n" },
          { type: "clean" },
          { type: "commits_at_least", count: 1 },
        ],
      },
      {
        label: "Add two more lines and run git diff before staging.",
        rules: [
          { type: "status", path: "app.txt", status: "modified" },
          { type: "work_contains", path: "app.txt", text: "Git is a version control system." },
          { type: "work_lines_at_least", path: "app.txt", count: 3 },
          { type: "ran", pattern: "^git\\s+diff(\\s+[^\\s-]\\S*)*$" },
        ],
      },
      {
        label: "Stage the file and run git diff --staged.",
        rules: [
          { type: "status", path: "app.txt", status: "staged" },
          { type: "ran", pattern: "^git\\s+diff\\b.*--(staged|cached)" },
        ],
      },
      {
        label: "Commit the longer file.",
        rules: [
          { type: "commits_at_least", count: 2 },
          { type: "clean" },
          { type: "head_contains", path: "app.txt", text: "Git is a version control system." },
          { type: "head_lines_at_least", path: "app.txt", count: 3 },
        ],
      },
    ],
    answer: {
      commands: [
        "git init",
        "printf 'Git is a version control system.\\n' > app.txt",
        "git add app.txt",
        'git commit -m "Describe Git"',
        "printf 'Git is a version control system.\\nSnapshots, not copies.\\nBranches are labels.\\n' > app.txt",
        "git diff",
        "git add app.txt",
        "git diff --staged",
        'git commit -m "Add two lines"',
      ],
      explanation: "The first commit is the one-line file. The second commit is the three-line file. The diffs were the previews.",
    },
  },
  {
    id: "lab-restore",
    worldId: "basics",
    track: "Basics",
    title: "3 · Restore and unstage",
    minutes: 8,
    xp: 50,
    kind: "command",
    summary: "Discard a working tree edit, then unstage without losing it.",
    concept:
      "git restore guide.md copies the index over the working tree file. Unstaged edits disappear.\n\ngit restore --staged guide.md does the other direction: the index goes back to HEAD, and the working tree file stays. git status after each step tells you which area changed.",
    prompt: "guide.md is already committed as stable. Add the word wip, inspect it, throw that edit away, then stage the word wip again and unstage it without deleting it.",
    setup: {
      commands: ["git init", "printf 'stable\\n' > guide.md", "git add guide.md", 'git commit -m "Write the guide"'],
    },
    rules: [],
    hints: [
      "printf 'stable\\nwip\\n' > guide.md",
      "git status and git diff, then git restore guide.md.",
      "Edit it again, git add guide.md, then git restore --staged guide.md.",
      "Do not commit. The stash and history should stay as they are.",
    ],
    goals: [
      {
        label: "Modify guide.md so it contains wip, then run git status and git diff.",
        rules: [
          { type: "status", path: "guide.md", status: "modified" },
          { type: "work_contains", path: "guide.md", text: "wip" },
          { type: "ran", pattern: "^git\\s+status\\b" },
          { type: "ran", pattern: "^git\\s+diff(\\s+[^\\s-]\\S*)*$" },
        ],
      },
      {
        label: "Discard the edit so guide.md is stable again.",
        rules: [
          { type: "file_equals", path: "guide.md", text: "stable\n" },
          { type: "clean" },
          { type: "ran", pattern: "^git\\s+restore(\\s+[^\\s-]\\S*)*$" },
        ],
      },
      {
        label: "Put wip back and check the status.",
        rules: [
          { type: "status", path: "guide.md", status: "modified" },
          { type: "work_contains", path: "guide.md", text: "wip" },
          { type: "ran", pattern: "^git\\s+status\\b" },
        ],
      },
      {
        label: "Stage guide.md.",
        rules: [
          { type: "status", path: "guide.md", status: "staged" },
          { type: "work_contains", path: "guide.md", text: "wip" },
        ],
      },
      {
        label: "Unstage it. Keep wip in the working tree and do not commit.",
        rules: [
          { type: "status", path: "guide.md", status: "modified" },
          { type: "work_contains", path: "guide.md", text: "wip" },
          { type: "commits", count: 1 },
          { type: "ran", pattern: "^git\\s+restore\\b.*--staged|^git\\s+reset\\s+HEAD\\b" },
        ],
      },
    ],
    answer: {
      commands: [
        "printf 'stable\\nwip\\n' > guide.md",
        "git status",
        "git diff",
        "git restore guide.md",
        "printf 'stable\\nwip\\n' > guide.md",
        "git status",
        "git add guide.md",
        "git restore --staged guide.md",
      ],
      explanation: "The commit still says stable. wip is only in the working tree, which is what unstage means.",
    },
  },
  {
    id: "lab-branch",
    worldId: "branches",
    track: "Branches",
    title: "4 · Create and switch branches",
    minutes: 7,
    xp: 45,
    kind: "command",
    summary: "feature-login does not leak onto main.",
    concept:
      "A branch is a label on a commit, not a copy of the folder. Commits move the branch HEAD is attached to. The other label stays.\n\nAfter you switch back to main, files that exist only on feature-login disappear from the working tree. They are still in that branch's snapshot.",
    prompt: "main already has a home page. Create feature-login, commit login.html containing the word Login, switch back to main, and list the branches.",
    setup: home,
    rules: [],
    hints: [
      "git switch -c feature-login",
      "printf '<h1>Login</h1>\\n' > login.html",
      "Commit on the feature branch, then git switch main.",
      "git branch shows both labels. The star is the one you are on.",
    ],
    goals: [
      { label: "Switch onto a new branch named feature-login.", rules: [{ type: "head", name: "feature-login" }] },
      {
        label: "Commit login.html containing Login.",
        rules: [
          { type: "head", name: "feature-login" },
          { type: "head_contains", path: "login.html", text: "Login" },
          { type: "clean" },
        ],
      },
      {
        label: "Switch back to main. login.html should be gone from this checkout, and still present on feature-login.",
        rules: [
          { type: "head", name: "main" },
          { type: "file_absent", path: "login.html" },
          { type: "head_absent", path: "login.html" },
          { type: "ref_contains", ref: "feature-login", path: "login.html", text: "Login" },
        ],
      },
      { label: "List every local branch.", rules: [{ type: "ran", pattern: "^git\\s+branch\\s*(-a|-v|-vv|--all)?\\s*$" }] },
    ],
    answer: {
      commands: [
        "git switch -c feature-login",
        "printf '<h1>Login</h1>\\n' > login.html",
        "git add login.html",
        'git commit -m "Add login page"',
        "git switch main",
        "git branch",
      ],
      explanation: "main never moved, so the login page is not in this checkout. feature-login still points at the commit that has it.",
    },
  },
  {
    id: "lab-merge",
    worldId: "branches",
    track: "Branches",
    title: "5 · Merge a feature branch",
    minutes: 6,
    xp: 45,
    kind: "command",
    summary: "Fast-forward feature-navbar into main.",
    concept:
      "If main has no commits of its own since the branch started, git merge slides the main label forward. That is a fast-forward: no merge commit, no conflict, the graph stays a straight line.",
    prompt: "Create feature-navbar, commit navbar.html containing Nav, return to main, and merge the branch.",
    setup: home,
    rules: [],
    hints: ["git switch -c feature-navbar", "Commit navbar.html on that branch.", "git switch main, then git merge feature-navbar."],
    goals: [
      { label: "Create feature-navbar and switch to it.", rules: [{ type: "head", name: "feature-navbar" }] },
      {
        label: "Commit navbar.html containing Nav.",
        rules: [
          { type: "head", name: "feature-navbar" },
          { type: "head_contains", path: "navbar.html", text: "Nav" },
          { type: "clean" },
        ],
      },
      {
        label: "Merge feature-navbar into main.",
        rules: [
          { type: "head", name: "main" },
          { type: "head_contains", path: "navbar.html", text: "Nav" },
          { type: "clean" },
        ],
      },
    ],
    answer: {
      commands: [
        "git switch -c feature-navbar",
        "printf '<nav>Nav</nav>\\n' > navbar.html",
        "git add navbar.html",
        'git commit -m "Add navbar"',
        "git switch main",
        "git merge feature-navbar",
      ],
      explanation: "main and feature-navbar point at the same commit. Git did not need a merge commit.",
    },
  },
  {
    id: "lab-conflict",
    worldId: "branches",
    track: "Branches",
    title: "6 · Resolve a merge conflict",
    minutes: 10,
    xp: 80,
    kind: "command",
    summary: "Two branches edit the same line in message.txt.",
    concept:
      "message.txt already says Hello Git. If you commit a different line on main and a different line on another branch that shares that parent, git merge stops.\n\nThe file then contains conflict markers: <<<<<<< HEAD, =======, and >>>>>>>. Delete the markers, keep both sentences, git add, and git commit. That commit has two parents.\n\nBranch from the original commit, not from the new main tip, or the merge will fast-forward and there will be no conflict. After the main commit: git switch -c feature HEAD~1.",
    prompt: "On main, commit “Hello Git - Main”. On feature, commit “Hello Git - Feature” from the original snapshot. Merge into main and keep both lines.",
    setup: {
      commands: ["git init", "printf 'Hello Git\\n' > message.txt", "git add message.txt", 'git commit -m "Hello Git"'],
    },
    rules: [],
    hints: [
      "On main: printf 'Hello Git - Main\\n' > message.txt, then add and commit.",
      "git switch -c feature HEAD~1",
      "On feature, write Hello Git - Feature, commit, switch back, git merge feature.",
      "Replace the markers with both lines, git add message.txt, git commit.",
    ],
    goals: [
      {
        label: "On main, commit a message.txt that contains Hello Git - Main.",
        rules: [
          { type: "head", name: "main" },
          { type: "head_contains", path: "message.txt", text: "Hello Git - Main" },
          { type: "commits_at_least", count: 2 },
          { type: "clean" },
        ],
      },
      {
        label: "On feature, commit Hello Git - Feature from the original commit so the branches diverge.",
        rules: [
          { type: "branch", name: "feature" },
          { type: "diverged", a: "main", b: "feature" },
          { type: "ref_contains", ref: "feature", path: "message.txt", text: "Hello Git - Feature" },
          { type: "ref_lacks", ref: "feature", path: "message.txt", text: "Hello Git - Main" },
        ],
      },
      { label: "Merge feature into main and stop on the conflict.", rules: [{ type: "merging" }] },
      {
        label: "Keep both lines, drop the conflict markers, and finish the merge commit.",
        rules: [
          { type: "head", name: "main" },
          { type: "not_merging" },
          { type: "parents", count: 2 },
          { type: "head_contains", path: "message.txt", text: "Hello Git - Main" },
          { type: "head_contains", path: "message.txt", text: "Hello Git - Feature" },
          { type: "head_lacks", path: "message.txt", text: "<<<<<<<" },
          { type: "clean" },
        ],
      },
    ],
    answer: {
      commands: [
        "printf 'Hello Git - Main\\n' > message.txt",
        "git add message.txt",
        'git commit -m "main line"',
        "git switch -c feature HEAD~1",
        "printf 'Hello Git - Feature\\n' > message.txt",
        "git add message.txt",
        'git commit -m "feature line"',
        "git switch main",
        "git merge feature",
        "printf 'Hello Git - Main\\nHello Git - Feature\\n' > message.txt",
        "git add message.txt",
        'git commit -m "Merge both lines"',
      ],
      explanation: "HEAD is a merge commit. Both edits are in the file, and both parents are still reachable.",
    },
  },
  {
    id: "lab-log",
    worldId: "history",
    track: "History",
    title: "7 · Explore history",
    minutes: 8,
    xp: 40,
    kind: "command",
    summary: "Five commits, then log, oneline, graph, and show.",
    concept:
      "git log walks backward from HEAD. The default form includes the author and the date. --oneline is the short form. --graph draws the parent links. git show prints one commit and the patch against its parent.\n\nNone of these commands move a branch.",
    prompt: "Make at least five commits. Then run git log, git log --oneline, git log --graph --oneline --all, and git show HEAD.",
    setup: empty,
    rules: [],
    hints: [
      "Five files, five commits. printf '1\\n' > 1.txt, add, commit, and repeat.",
      "git log shows the author and timestamp. Do this before the short forms.",
      "git log --oneline, then git log --graph --oneline --all.",
      "git show HEAD is one commit, not the whole list.",
    ],
    goals: [
      { label: "Create at least five commits.", rules: [{ type: "commits_at_least", count: 5 }] },
      {
        label: "Run git log and read the author and date.",
        rules: [{ type: "ran", pattern: "^git\\s+log\\s*$" }],
      },
      { label: "Run a one-line log.", rules: [{ type: "ran", pattern: "^git\\s+log\\b.*--oneline" }] },
      { label: "Run a log with a branch graph.", rules: [{ type: "ran", pattern: "^git\\s+log\\b.*--graph" }] },
      { label: "Show a single commit.", rules: [{ type: "ran", pattern: "^git\\s+show\\b" }] },
    ],
    answer: {
      commands: [
        "git init",
        "printf '1\\n' > 1.txt",
        "git add 1.txt",
        'git commit -m "one"',
        "printf '2\\n' > 2.txt",
        "git add 2.txt",
        'git commit -m "two"',
        "printf '3\\n' > 3.txt",
        "git add 3.txt",
        'git commit -m "three"',
        "printf '4\\n' > 4.txt",
        "git add 4.txt",
        'git commit -m "four"',
        "printf '5\\n' > 5.txt",
        "git add 5.txt",
        'git commit -m "five"',
        "git log",
        "git log --oneline",
        "git log --graph --oneline --all",
        "git show HEAD",
      ],
      explanation: "The long log is the author and date. --oneline and --graph are views of the same commits. git show is one of them, plus the patch.",
    },
  },
  {
    id: "lab-reset",
    worldId: "history",
    track: "History",
    title: "8 · Soft, mixed, and hard reset",
    minutes: 10,
    xp: 70,
    kind: "command",
    summary: "Move HEAD back one commit three different ways.",
    concept:
      "git reset moves the branch. The flag decides what happens to the index and the working tree.\n\n--soft moves only the branch. The undone commit still looks staged.\n\n--mixed, the default, also resets the index. A new file from that commit becomes untracked.\n\n--hard also resets the working tree. The file is gone. Each part of this drill loads a fresh three-commit repository so a hard reset cannot wreck the previous experiment.",
    prompt: "Commit a.txt, b.txt, and c.txt as three commits containing A, B, and C. Soft-reset once. Then mixed-reset a fresh copy. Then hard-reset a third copy. Use HEAD~1 each time.",
    setup: empty,
    rules: [],
    hints: [
      "printf 'A\\n' > a.txt, commit “Commit 1”. Same for B and C.",
      "git reset --soft HEAD~1 leaves c.txt staged.",
      "On the next repository: git reset --mixed HEAD~1 leaves c.txt untracked.",
      "On the last one: git reset --hard HEAD~1 deletes c.txt.",
    ],
    goals: [
      {
        label: "Make three commits: a.txt is A, b.txt is B, c.txt is C.",
        rules: [
          { type: "commits", count: 3 },
          { type: "head_equals", path: "a.txt", text: "A\n" },
          { type: "head_equals", path: "b.txt", text: "B\n" },
          { type: "head_equals", path: "c.txt", text: "C\n" },
          { type: "message", text: "Commit 1" },
          { type: "message", text: "Commit 2" },
          { type: "message", text: "Commit 3" },
          { type: "clean" },
        ],
      },
      {
        label: "Soft-reset HEAD~1. c.txt should stay staged.",
        rules: [
          { type: "commits", count: 2 },
          { type: "head_equals", path: "a.txt", text: "A\n" },
          { type: "head_equals", path: "b.txt", text: "B\n" },
          { type: "head_absent", path: "c.txt" },
          { type: "file_equals", path: "c.txt", text: "C\n" },
          { type: "status", path: "c.txt", status: "staged" },
          { type: "ran", pattern: "^git\\s+reset\\b.*--soft" },
        ],
        advance: three,
        advanceNote: "Soft reset saved. A fresh repository with all three commits is ready for the mixed reset.",
      },
      {
        label: "Mixed-reset HEAD~1. c.txt should become untracked.",
        rules: [
          { type: "commits", count: 2 },
          { type: "head_absent", path: "c.txt" },
          { type: "file_equals", path: "c.txt", text: "C\n" },
          { type: "status", path: "c.txt", status: "untracked" },
          { type: "ran", pattern: "^git\\s+reset\\b(?![^\\n]*--(?:soft|hard))" },
        ],
        advance: three,
        advanceNote: "Mixed reset saved. One last fresh repository is ready for the hard reset.",
      },
      {
        label: "Hard-reset HEAD~1. c.txt should disappear and the tree should be clean.",
        rules: [
          { type: "commits", count: 2 },
          { type: "head_equals", path: "a.txt", text: "A\n" },
          { type: "file_absent", path: "c.txt" },
          { type: "clean" },
          { type: "ran", pattern: "^git\\s+reset\\b.*--hard" },
        ],
      },
    ],
    answer: {
      commands: [
        "git init",
        "printf 'A\\n' > a.txt",
        "git add a.txt",
        'git commit -m "Commit 1"',
        "printf 'B\\n' > b.txt",
        "git add b.txt",
        'git commit -m "Commit 2"',
        "printf 'C\\n' > c.txt",
        "git add c.txt",
        'git commit -m "Commit 3"',
        "git reset --soft HEAD~1",
        "git reset --mixed HEAD~1",
        "git reset --hard HEAD~1",
      ],
      explanation: "Same pointer movement, three different outcomes for the file from Commit 3. Hard reset is the one that deletes work.",
    },
  },
  {
    id: "lab-remote",
    worldId: "remotes",
    track: "Remotes",
    title: "9 · Push, pull request, pull",
    minutes: 10,
    xp: 80,
    kind: "command",
    summary: "Publish main, push a branch, merge it on origin, pull.",
    concept:
      "This sandbox cannot open github.com. origin is a simulated remote at /remotes/origin.git. git remote, push, and pull behave like Git against that remote.\n\nA pull request here is gh pr merge. It moves origin/main and leaves your local main alone, which is what GitHub's merge button does. Then you pull.",
    prompt: "Commit a README containing practice, add origin, push main, push feature/docs, merge that pull request, and pull it into local main.",
    showOrigin: true,
    prBranch: "feature/docs",
    setup: { commands: [], catalog: { url: "/remotes/origin.git", commands: ["git init"] } },
    rules: [],
    hints: [
      "git remote add origin /remotes/origin.git",
      "git remote -v, then git push -u origin main.",
      "git switch -c feature/docs, commit docs.txt containing notes, git push -u origin feature/docs.",
      "gh pr merge feature/docs, then git switch main and git pull.",
    ],
    goals: [
      {
        label: "Commit README.md containing practice.",
        rules: [
          { type: "head_contains", path: "README.md", text: "practice" },
          { type: "clean" },
          { type: "commits_at_least", count: 1 },
        ],
      },
      {
        label: "Add origin and verify it with git remote -v.",
        rules: [
          { type: "remote", name: "origin" },
          { type: "ran", pattern: "^git\\s+remote\\b.*-v" },
        ],
      },
      {
        label: "Push main and set the upstream.",
        rules: [{ type: "remote_matches_head", remote: "origin", branch: "main" }],
      },
      {
        label: "Commit docs.txt containing notes on feature/docs and push that branch.",
        rules: [
          { type: "branch", name: "feature/docs" },
          { type: "ref_contains", ref: "feature/docs", path: "docs.txt", text: "notes" },
          { type: "remote_matches_branch", remote: "origin", branch: "feature/docs" },
        ],
      },
      {
        label: "Merge the pull request on origin without moving your local main yet.",
        rules: [
          { type: "remote_file_contains", remote: "origin", branch: "main", path: "docs.txt", text: "notes" },
          { type: "ref_lacks", ref: "main", path: "docs.txt", text: "notes" },
        ],
      },
      {
        label: "Pull so local main contains notes.",
        rules: [
          { type: "head", name: "main" },
          { type: "head_contains", path: "docs.txt", text: "notes" },
          { type: "clean" },
        ],
      },
    ],
    answer: {
      commands: [
        "git init",
        "printf 'practice\\n' > README.md",
        "git add README.md",
        'git commit -m "Initial commit"',
        "git remote add origin /remotes/origin.git",
        "git remote -v",
        "git push -u origin main",
        "git switch -c feature/docs",
        "printf 'notes\\n' > docs.txt",
        "git add docs.txt",
        'git commit -m "Add notes"',
        "git push -u origin feature/docs",
        "gh pr merge feature/docs",
        "git switch main",
        "git pull",
      ],
      explanation: "origin/main received the feature commit from the pull request. Pull fast-forwarded your local main to match.",
    },
  },
  {
    id: "lab-site",
    worldId: "capstone",
    track: "Capstone",
    title: "10 · Ship a small site",
    minutes: 14,
    xp: 100,
    kind: "command",
    summary: "Three branches, three merges, then a conflict you cause on purpose.",
    concept:
      "This is the small version of a website change: feature/login, feature/navbar, and bugfix/footer, each merged into main.\n\nThen create a conflict yourself. Branch topic before you commit the main version of README.md, write a different first line on each side, merge, and keep both lines. The last commit on main should have two parents.",
    prompt: "Commit a home page, land the three branches on main, then resolve an intentional README conflict between main and topic.",
    setup: empty,
    rules: [],
    hints: [
      "index.html must contain Home. login.html must contain Login. navbar.html must contain Nav. footer.html must contain Footer.",
      "Make each branch from main, commit, switch back, and git merge it.",
      "git switch -c topic before the main README commit. Topic's file should say Hello Git - Feature.",
      "Main's README should say Hello Git - Main. Merge topic and keep both lines.",
    ],
    goals: [
      {
        label: "Commit index.html containing Home on main.",
        rules: [
          { type: "head", name: "main" },
          { type: "head_contains", path: "index.html", text: "Home" },
          { type: "clean" },
        ],
      },
      {
        label: "Commit login.html containing Login on feature/login.",
        rules: [{ type: "ref_contains", ref: "feature/login", path: "login.html", text: "Login" }],
      },
      {
        label: "Commit navbar.html containing Nav on feature/navbar.",
        rules: [{ type: "ref_contains", ref: "feature/navbar", path: "navbar.html", text: "Nav" }],
      },
      {
        label: "Commit footer.html containing Footer on bugfix/footer.",
        rules: [{ type: "ref_contains", ref: "bugfix/footer", path: "footer.html", text: "Footer" }],
      },
      {
        label: "Merge all three branches into main.",
        rules: [
          { type: "head", name: "main" },
          { type: "head_contains", path: "login.html", text: "Login" },
          { type: "head_contains", path: "navbar.html", text: "Nav" },
          { type: "head_contains", path: "footer.html", text: "Footer" },
          { type: "clean" },
        ],
      },
      {
        label: "Diverge main and topic: Main on one side, Feature on the other.",
        rules: [
          { type: "head", name: "main" },
          { type: "head_contains", path: "README.md", text: "Hello Git - Main" },
          { type: "branch", name: "topic" },
          { type: "diverged", a: "main", b: "topic" },
          { type: "ref_contains", ref: "topic", path: "README.md", text: "Hello Git - Feature" },
          { type: "not_merging" },
        ],
      },
      {
        label: "Merge topic into main, keep both lines, and finish the merge.",
        rules: [
          { type: "head", name: "main" },
          { type: "not_merging" },
          { type: "parents", count: 2 },
          { type: "head_contains", path: "README.md", text: "Hello Git - Main" },
          { type: "head_contains", path: "README.md", text: "Hello Git - Feature" },
          { type: "head_lacks", path: "README.md", text: "<<<<<<<" },
          { type: "clean" },
        ],
      },
    ],
    answer: {
      commands: [
        "git init",
        "printf '<h1>Home</h1>\\n' > index.html",
        "git add index.html",
        'git commit -m "Home page"',
        "git switch -c feature/login",
        "printf '<h1>Login</h1>\\n' > login.html",
        "git add login.html",
        'git commit -m "Login page"',
        "git switch main",
        "git merge feature/login",
        "git switch -c feature/navbar",
        "printf '<nav>Nav</nav>\\n' > navbar.html",
        "git add navbar.html",
        'git commit -m "Navbar"',
        "git switch main",
        "git merge feature/navbar",
        "git switch -c bugfix/footer",
        "printf '<footer>Footer</footer>\\n' > footer.html",
        "git add footer.html",
        'git commit -m "Fix footer"',
        "git switch main",
        "git merge bugfix/footer",
        "git switch -c topic",
        "printf 'Hello Git - Feature\\n' > README.md",
        "git add README.md",
        'git commit -m "Feature readme"',
        "git switch main",
        "printf 'Hello Git - Main\\n' > README.md",
        "git add README.md",
        'git commit -m "Main readme"',
        "git merge topic",
        "printf 'Hello Git - Main\\nHello Git - Feature\\n' > README.md",
        "git add README.md",
        'git commit -m "Resolve readme"',
      ],
      explanation: "main contains the three pages and a merge commit for the README. The graph shows topic joining main.",
    },
  },
  {
    id: "lab-stash",
    worldId: "expert",
    track: "Expert",
    title: "11 · Stash, switch, pop",
    minutes: 6,
    xp: 50,
    kind: "command",
    summary: "Park a dirty file so you can change branches.",
    concept:
      "git stash lifts tracked edits out of the working tree and the index. History does not grow. You can switch branches, then git stash pop puts the edit back.\n\nPop on the branch where the work belongs. Here that branch is feature.",
    prompt: "app.txt has an uncommitted wip edit on feature. Stash it, visit main, come back to feature, and pop the stash.",
    setup: {
      commands: [
        "git init",
        "printf 'base\\n' > app.txt",
        "git add app.txt",
        'git commit -m "base"',
        "git switch -c feature",
        "printf 'base\\nwip\\n' > app.txt",
      ],
    },
    rules: [],
    hints: ["git stash", "git switch main", "git switch feature", "git stash pop"],
    goals: [
      { label: "Stash the edit so the tree is clean.", rules: [{ type: "clean" }, { type: "stash_at_least", count: 1 }] },
      { label: "Switch to main while the stash is still saved.", rules: [{ type: "head", name: "main" }, { type: "stash_at_least", count: 1 }] },
      {
        label: "Return to feature and pop the stash.",
        rules: [
          { type: "head", name: "feature" },
          { type: "file_equals", path: "app.txt", text: "base\nwip\n" },
          { type: "stash_count", count: 0 },
        ],
      },
    ],
    answer: {
      commands: ["git stash", "git switch main", "git switch feature", "git stash pop"],
      explanation: "The wip edit never became a commit. It left the working tree, waited, and came back on feature.",
    },
  },
  {
    id: "lab-revert",
    worldId: "expert",
    track: "Expert",
    title: "12 · Revert without erasing",
    minutes: 5,
    xp: 50,
    kind: "command",
    summary: "Undo a commit by adding another commit.",
    concept:
      "reset moves the branch pointer and can hide a commit from the branch. That is fine locally, and painful if someone already pulled it.\n\ngit revert writes a new commit that is the inverse of an old one. The bad commit stays in git log.",
    prompt: "Revert the latest commit so banner.txt reads good again. The bad commit must remain in history.",
    setup: {
      commands: [
        "git init",
        "printf 'good\\n' > banner.txt",
        "git add banner.txt",
        'git commit -m "good banner"',
        "printf 'bad\\n' > banner.txt",
        "git add banner.txt",
        'git commit -m "bad banner"',
      ],
    },
    rules: [],
    hints: ["Do not reset.", "git revert HEAD"],
    goals: [
      {
        label: "Revert HEAD. Keep the bad banner commit in the log.",
        rules: [
          { type: "head_equals", path: "banner.txt", text: "good\n" },
          { type: "commits_at_least", count: 3 },
          { type: "log_has", text: "bad banner" },
          { type: "clean" },
        ],
      },
    ],
    answer: {
      commands: ["git revert HEAD"],
      explanation: "A third commit undoes the second. The bad banner is still in the history, which is the point of revert.",
    },
  },
  {
    id: "lab-reflog",
    worldId: "expert",
    track: "Expert",
    title: "13 · Rescue a commit",
    minutes: 8,
    xp: 70,
    kind: "command",
    summary: "Hard-reset, then recover the lost commit from the reflog.",
    concept:
      "A hard reset moves the branch away from a commit. If no branch points at it, git log will not show it. The reflog still remembers where HEAD has been.\n\nHEAD@{1} is the previous position. git switch -c rescue HEAD@{1} puts a new label on that commit so it is safe again. A short commit id from the reflog works too.",
    prompt: "Hard-reset away the commit that added lost.txt. Read the reflog. Create a branch named rescue on that commit.",
    setup: {
      commands: [
        "git init",
        "printf 'keep\\n' > keep.txt",
        "git add keep.txt",
        'git commit -m "keep"',
        "printf 'rescue me\\n' > lost.txt",
        "git add lost.txt",
        'git commit -m "lose this"',
      ],
    },
    rules: [],
    hints: [
      "git reset --hard HEAD~1",
      "git reflog",
      "git switch -c rescue HEAD@{1}",
    ],
    goals: [
      {
        label: "Hard-reset HEAD~1 so lost.txt is gone from this branch.",
        rules: [
          { type: "commits", count: 1 },
          { type: "file_absent", path: "lost.txt" },
          { type: "head_equals", path: "keep.txt", text: "keep\n" },
          { type: "ran", pattern: "^git\\s+reset\\b.*--hard" },
        ],
      },
      {
        label: "Read the reflog before you restore anything.",
        rules: [
          { type: "ran", pattern: "^git\\s+reflog\\b" },
          { type: "file_absent", path: "lost.txt" },
        ],
      },
      {
        label: "Create branch rescue pointing at the lost commit.",
        rules: [
          { type: "branch", name: "rescue" },
          { type: "ref_contains", ref: "rescue", path: "lost.txt", text: "rescue me" },
        ],
      },
    ],
    answer: {
      commands: ["git reset --hard HEAD~1", "git reflog", "git switch -c rescue HEAD@{1}"],
      explanation: "main stays on the first commit. rescue points at the commit reset had moved away from. The reflog was the map.",
    },
  },
];

export function labById(id: string) {
  return LABS.find((lab) => lab.id === id) ?? null;
}

export function labsIn(worldId: string) {
  return LABS.filter((lab) => lab.worldId === worldId);
}

export function nextLab(id: string) {
  const index = LABS.findIndex((lab) => lab.id === id);
  return index >= 0 ? LABS[index + 1] ?? null : null;
}
