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
  { id: "files", index: 7, title: "Files", blurb: "Ignore noise, set your name, amend a message, and rename a file." },
  { id: "releases", index: 8, title: "Releases", blurb: "Put a tag on the commit you are shipping." },
  { id: "rewrite", index: 9, title: "Rewrite", blurb: "Rebase a feature onto main, then cherry-pick a hotfix." },
  { id: "search", index: 10, title: "Search", blurb: "Bisect a regression and read blame." },
  { id: "power", index: 11, title: "Power tools", blurb: "A rejecting hook, a second worktree, and a submodule." },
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
  {
    id: "lab-ignore",
    worldId: "files",
    track: "Files",
    title: "14 · Ignore the noise",
    minutes: 6,
    xp: 45,
    kind: "command",
    summary: "Keep notes.txt. Leave debug.log out of history.",
    concept:
      "A .gitignore pattern stops matching untracked files from showing up as work you should commit.\n\nIt does not delete the file. It only tells Git to look away. Tracked files that were committed earlier stay tracked.",
    prompt: "debug.log is noise and notes.txt is the note worth keeping. Ignore every .log file, then commit the note and the ignore rule. debug.log must not be in the commit.",
    setup: empty,
    rules: [],
    hints: ["printf '*.log\\n' > .gitignore", "Stage notes.txt and .gitignore, not debug.log.", "git status should stop listing the log as untracked once the pattern is committed."],
    goals: [
      { label: "Create debug.log and notes.txt.", rules: [{ type: "file_exists", path: "debug.log" }, { type: "file_exists", path: "notes.txt" }] },
      {
        label: "Commit .gitignore so it ignores *.log, and commit notes.txt.",
        rules: [
          { type: "head_contains", path: ".gitignore", text: "*.log" },
          { type: "head_contains", path: "notes.txt", text: "keep" },
          { type: "head_absent", path: "debug.log" },
          { type: "clean" },
        ],
      },
    ],
    answer: {
      commands: [
        "git init",
        "printf 'noise\\n' > debug.log",
        "printf 'keep\\n' > notes.txt",
        "printf '*.log\\n' > .gitignore",
        "git add notes.txt .gitignore",
        'git commit -m "Keep the notes"',
      ],
      explanation: "debug.log is still on disk. It is not in the snapshot, because the ignore rule was committed with the note.",
    },
  },
  {
    id: "lab-config",
    worldId: "files",
    track: "Files",
    title: "15 · Set the author",
    minutes: 4,
    xp: 30,
    kind: "command",
    summary: "Future commits should be authored as Ada.",
    concept: "git config user.name is the name written into commits you create after this. It does not rewrite commits that already exist.",
    prompt: "Set user.name so it includes Ada. Leave the existing commit alone.",
    setup: home,
    rules: [],
    hints: ["git config user.name \"Ada Lovelace\""],
    goals: [{ label: "user.name includes Ada.", rules: [{ type: "config_name", text: "Ada" }, { type: "commits", count: 1 }] }],
    answer: {
      commands: ['git config user.name "Ada Lovelace"'],
      explanation: "The next commit will carry that name. The Home commit was not rewritten.",
    },
  },
  {
    id: "lab-amend",
    worldId: "files",
    track: "Files",
    title: "16 · Amend the message",
    minutes: 5,
    xp: 40,
    kind: "command",
    summary: "Replace a typo message without adding a second commit.",
    concept:
      "git commit --amend replaces the tip commit when you are the only one who has it.\n\nHistory still has one commit. The old message is gone because that commit object was replaced.",
    prompt: "The latest message says typo. Amend it so the message contains fixed, and do not add another commit.",
    setup: {
      commands: ["git init", "printf 'note\\n' > notes.txt", "git add notes.txt", 'git commit -m "typo"'],
    },
    rules: [],
    hints: ["git commit --amend -m \"fixed the note\""],
    goals: [
      {
        label: "HEAD's message contains fixed, the word typo is gone, and there is still one commit.",
        rules: [
          { type: "head_message", text: "fixed" },
          { type: "no_message", text: "typo" },
          { type: "commits", count: 1 },
          { type: "clean" },
        ],
      },
    ],
    answer: {
      commands: ['git commit --amend -m "fixed the note"'],
      explanation: "Amend swapped the tip commit for a new one with the corrected message. The file did not need to change.",
    },
  },
  {
    id: "lab-rename",
    worldId: "files",
    track: "Files",
    title: "17 · Rename a tracked file",
    minutes: 5,
    xp: 40,
    kind: "command",
    summary: "git mv records the rename in the index.",
    concept: "git mv moves the working tree file and stages the rename. A plain mv would look like a deletion plus an untracked file until you stage both sides.",
    prompt: "Rename app.txt to guide.md and commit that rename. The old path must leave the snapshot.",
    setup: {
      commands: ["git init", "printf 'guide\\n' > app.txt", "git add app.txt", 'git commit -m "Add the page"'],
    },
    rules: [],
    hints: ["git mv app.txt guide.md", "Then commit."],
    goals: [
      {
        label: "guide.md is in HEAD and app.txt is not.",
        rules: [
          { type: "head_contains", path: "guide.md", text: "guide" },
          { type: "head_absent", path: "app.txt" },
          { type: "file_absent", path: "app.txt" },
          { type: "clean" },
          { type: "commits_at_least", count: 2 },
        ],
      },
    ],
    answer: {
      commands: ["git mv app.txt guide.md", 'git commit -m "Rename the guide"'],
      explanation: "The snapshot now stores guide.md. app.txt is not in the commit and not in the working tree.",
    },
  },
  {
    id: "lab-tag",
    worldId: "releases",
    track: "Releases",
    title: "18 · Tag a release",
    minutes: 5,
    xp: 40,
    kind: "command",
    summary: "Name the current commit v1.0.0.",
    concept: "A tag is a name stuck to one commit. Unlike a branch, it does not move when you commit again.",
    prompt: "The version file is already committed. Tag this commit v1.0.0 and do not add another commit.",
    setup: {
      commands: ["git init", "printf '1.0.0\\n' > VERSION", "git add VERSION", 'git commit -m "Release candidate"'],
    },
    rules: [],
    hints: ["git tag v1.0.0", "git tag lists the names."],
    goals: [
      {
        label: "Tag v1.0.0 points at HEAD, and history still has one commit.",
        rules: [
          { type: "tag", name: "v1.0.0" },
          { type: "commits", count: 1 },
          { type: "clean" },
        ],
      },
    ],
    answer: {
      commands: ["git tag v1.0.0"],
      explanation: "v1.0.0 is another name for the same commit main is on. The next commit will not drag the tag along.",
    },
  },
  {
    id: "lab-rebase",
    worldId: "rewrite",
    track: "Rewrite",
    title: "19 · Rebase the feature",
    minutes: 8,
    xp: 60,
    kind: "command",
    summary: "Replay the feature commit on top of the newer main.",
    concept:
      "Rebase copies your commits onto a new base. The feature work should sit after main's latest commit, not beside it.\n\nStay on feature. main itself should not be rewritten.",
    prompt: "main moved after feature branched. Replay feature onto the new main so feature contains both the main line and the feature note.",
    setup: {
      commands: [
        "git init",
        "printf 'base\\n' > app.txt",
        "git add app.txt",
        'git commit -m "base"',
        "git switch -c feature",
        "printf 'feature note\\n' > feature.txt",
        "git add feature.txt",
        'git commit -m "feature work"',
        "git switch main",
        "printf 'main line\\n' > main.txt",
        "git add main.txt",
        'git commit -m "main moves"',
        "git switch feature",
      ],
    },
    rules: [],
    hints: ["You are already on feature.", "git rebase main"],
    goals: [
      {
        label: "feature contains the feature note and the main line, and you are on feature.",
        rules: [
          { type: "head", name: "feature" },
          { type: "head_contains", path: "feature.txt", text: "feature note" },
          { type: "head_contains", path: "main.txt", text: "main line" },
          { type: "not_rebasing" },
          { type: "clean" },
        ],
      },
    ],
    answer: {
      commands: ["git rebase main"],
      explanation: "feature was replayed on top of main. main's own tip did not move.",
    },
  },
  {
    id: "lab-cherry",
    worldId: "rewrite",
    track: "Rewrite",
    title: "20 · Cherry-pick the hotfix",
    minutes: 7,
    xp: 55,
    kind: "command",
    summary: "Copy one hotfix commit onto main. Leave the rest of the branch behind.",
    concept: "Cherry-pick copies a single commit onto your current branch. The branch you copied from stays where it was.",
    prompt: "hotfix has a commit that adds fix.txt. You are on main. Bring that fix onto main without merging the whole hotfix branch.",
    setup: {
      commands: [
        "git init",
        "printf 'app\\n' > app.txt",
        "git add app.txt",
        'git commit -m "app"',
        "git switch -c hotfix",
        "printf 'fixed\\n' > fix.txt",
        "git add fix.txt",
        'git commit -m "hotfix"',
        "git switch main",
      ],
    },
    rules: [],
    hints: ["git cherry-pick hotfix"],
    goals: [
      {
        label: "main contains fix.txt, and branch hotfix still exists.",
        rules: [
          { type: "head", name: "main" },
          { type: "head_contains", path: "fix.txt", text: "fixed" },
          { type: "branch", name: "hotfix" },
          { type: "clean" },
        ],
      },
    ],
    answer: {
      commands: ["git cherry-pick hotfix"],
      explanation: "main grew a new commit with the same change. hotfix still points at the original.",
    },
  },
  {
    id: "lab-bisect",
    worldId: "search",
    track: "Search",
    title: "21 · Bisect the regression",
    minutes: 8,
    xp: 70,
    kind: "command",
    summary: "Find the first commit that introduced BUG.",
    concept:
      "Bisect halves the history. Mark the current tip bad and an older commit good, or let a test decide.\n\nA test that exits 0 is good. Exiting 1 is bad. A leading ! flips grep.",
    prompt: "app.txt starts saying ok and later says BUG. Find the first bad commit. When bisect stops, HEAD should be the commit whose message contains ship.",
    setup: {
      commands: [
        "git init",
        "printf 'ok\\n' > app.txt",
        "git add app.txt",
        'git commit -m "start"',
        "printf 'ok\\nstill\\n' > app.txt",
        "git add app.txt",
        'git commit -m "still fine"',
        "printf 'BUG\\n' > app.txt",
        "git add app.txt",
        'git commit -m "ship the bug"',
        "printf 'BUG\\nextra\\n' > app.txt",
        "git add app.txt",
        'git commit -m "later"',
      ],
    },
    rules: [],
    hints: ["git bisect start", "git bisect bad", "git bisect good HEAD~3"],
    goals: [
      {
        label: "Bisect lands on the commit that shipped the bug.",
        rules: [
          { type: "ran", pattern: "^git\\s+bisect\\b" },
          { type: "head_message", text: "ship" },
          { type: "head_contains", path: "app.txt", text: "BUG" },
        ],
      },
    ],
    answer: {
      commands: ["git bisect start", "git bisect bad", "git bisect good HEAD~3"],
      explanation: "The test treated a file containing BUG as bad. Bisect stopped on the first commit that introduced it.",
    },
  },
  {
    id: "lab-blame",
    worldId: "search",
    track: "Search",
    title: "22 · Read blame",
    minutes: 4,
    xp: 30,
    kind: "command",
    summary: "See which commit last touched app.txt.",
    concept: "git blame annotates each line with the commit that last changed it. It does not modify the file.",
    prompt: "Run blame on app.txt. Do not change the file or add a commit.",
    setup: {
      commands: ["git init", "printf 'owned\\n' > app.txt", "git add app.txt", 'git commit -m "Own the line"'],
    },
    rules: [],
    hints: ["git blame app.txt"],
    goals: [
      {
        label: "Blame has been run, and the file is unchanged.",
        rules: [
          { type: "ran", pattern: "^git\\s+blame\\b" },
          { type: "head_equals", path: "app.txt", text: "owned\n" },
          { type: "commits", count: 1 },
          { type: "clean" },
        ],
      },
    ],
    answer: {
      commands: ["git blame app.txt"],
      explanation: "Blame only reads history. The working tree stayed clean.",
    },
  },
  {
    id: "lab-hook",
    worldId: "power",
    track: "Power tools",
    title: "23 · A hook that rejects a token",
    minutes: 8,
    xp: 65,
    kind: "command",
    summary: "Install a pre-commit hook, watch it refuse TODO-FAIL, then commit a clean file.",
    concept:
      "A pre-commit hook runs before the commit is written. This sandbox refuses the commit when the hook mentions TODO-FAIL and that token is staged.\n\nTake the token out of the staged snapshot, then commit again.",
    prompt: "Write a pre-commit hook that mentions TODO-FAIL. Stage notes.txt containing that token and watch the commit fail. Replace the token with ready and commit that instead.",
    setup: {
      commands: ["git init", "printf 'base\\n' > README.md", "git add README.md", 'git commit -m "base"'],
    },
    rules: [],
    hints: [
      "printf 'reject TODO-FAIL\\n' > .git/hooks/pre-commit",
      "A commit of notes.txt that still contains TODO-FAIL will be refused.",
      "printf 'ready\\n' > notes.txt, then add and commit.",
    ],
    goals: [
      { label: "The pre-commit hook is installed.", rules: [{ type: "hook", name: "pre-commit" }] },
      {
        label: "A commit was refused while TODO-FAIL was still staged.",
        rules: [
          { type: "hook", name: "pre-commit" },
          { type: "ran", pattern: "^git\\s+commit\\b" },
          { type: "status", path: "notes.txt", status: "staged" },
          { type: "work_contains", path: "notes.txt", text: "TODO-FAIL" },
          { type: "commits", count: 1 },
        ],
      },
      {
        label: "notes.txt is committed without the token.",
        rules: [
          { type: "head_contains", path: "notes.txt", text: "ready" },
          { type: "head_lacks", path: "notes.txt", text: "TODO-FAIL" },
          { type: "commits_at_least", count: 2 },
          { type: "clean" },
        ],
      },
    ],
    answer: {
      commands: [
        "printf 'reject TODO-FAIL\\n' > .git/hooks/pre-commit",
        "printf 'TODO-FAIL\\n' > notes.txt",
        "git add notes.txt",
        'git commit -m "bad"',
        "printf 'ready\\n' > notes.txt",
        "git add notes.txt",
        'git commit -m "Clean notes"',
      ],
      explanation: "The first commit never happened. The hook saw the token. The second commit stored ready instead.",
    },
  },
  {
    id: "lab-worktree",
    worldId: "power",
    track: "Power tools",
    title: "24 · Add a worktree",
    minutes: 6,
    xp: 50,
    kind: "command",
    summary: "Check out a hotfix without leaving main.",
    concept: "A linked worktree is a second checkout. main stays checked out here. The new directory holds the other branch.",
    prompt: "Create a linked worktree at hotfix on a new branch named hotfix, starting from main. Stay on main in this terminal.",
    setup: home,
    rules: [],
    hints: ["git worktree add -b hotfix hotfix main"],
    goals: [
      {
        label: "A worktree exists at hotfix, branch hotfix exists, and this checkout is still main.",
        rules: [
          { type: "worktree", path: "hotfix" },
          { type: "branch", name: "hotfix" },
          { type: "head", name: "main" },
        ],
      },
    ],
    answer: {
      commands: ["git worktree add -b hotfix hotfix main"],
      explanation: "hotfix is checked out in the linked worktree. This terminal did not switch off main.",
    },
  },
  {
    id: "lab-submodule",
    worldId: "power",
    track: "Power tools",
    title: "25 · Add a submodule",
    minutes: 7,
    xp: 55,
    kind: "command",
    summary: "Pin another repository inside this one and commit the pin.",
    concept:
      "git submodule add records another repository at a path and writes .gitmodules.\n\nThe files are staged. Commit them so the pin is part of this repository.",
    prompt: "Add a submodule from /remotes/lib.git at vendor/lib, then commit it. .gitmodules must mention that path.",
    setup: home,
    rules: [],
    hints: ["git submodule add /remotes/lib.git vendor/lib", "Then commit."],
    goals: [
      {
        label: "vendor/lib is a submodule and .gitmodules is committed.",
        rules: [
          { type: "submodule", path: "vendor/lib" },
          { type: "head_contains", path: ".gitmodules", text: "vendor/lib" },
          { type: "clean" },
          { type: "commits_at_least", count: 2 },
        ],
      },
    ],
    answer: {
      commands: ["git submodule add /remotes/lib.git vendor/lib", 'git commit -m "Pin the library"'],
      explanation: ".gitmodules and the submodule files are in the new commit. The other repository is pinned at vendor/lib.",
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
