import type { SetupSpec } from "@/lib/git/engine";
import type { Rule } from "@/lib/check";

export interface Goal {
  label: string;
  rules: Rule[];
  advance?: SetupSpec;
  advanceNote?: string;
}

export interface Lesson {
  id: string;
  worldId: string;
  title: string;
  minutes: number;
  xp: number;
  kind: "command" | "quiz" | "boss";
  summary: string;
  concept: string;
  prompt: string;
  steps?: string[];
  setup: SetupSpec;
  rules: Rule[];
  hints: string[];
  answer: { commands: string[]; explanation: string };
  goals?: Goal[];
  track?: string;
  showOrigin?: boolean;
  prBranch?: string;
}

export interface World {
  id: string;
  index: number;
  title: string;
  blurb: string;
}

export const WORLDS: World[] = [
  { id: "fundamentals", index: 1, title: "Fundamentals", blurb: "Snapshots, the three areas, and your first commit." },
  { id: "branching", index: 2, title: "Branching", blurb: "Labels, HEAD, fast-forward, and conflicts." },
  { id: "history", index: 3, title: "History", blurb: "Restore, reset, revert, and the reflog." },
  { id: "remotes", index: 4, title: "Remotes", blurb: "A simulated origin: push, fetch, and pull." },
  { id: "ship", index: 5, title: "Ship it", blurb: "Stash, tags, and a release mission." },
];

const empty: SetupSpec = { commands: [] };

export const LESSONS: Lesson[] = [
  {
    id: "what-is-git",
    worldId: "fundamentals",
    title: "Create the repository",
    minutes: 4,
    xp: 20,
    kind: "command",
    summary: "Initialize a folder and read what Git says about it.",
    concept:
      "Git is a local history tool. Each commit is a snapshot of the files you chose to save, plus a pointer to the snapshot before it.\n\nGitHub is a website that hosts Git repositories. You can learn every command here without an account. git init creates the repository. git status compares your files, the staging area, and history — it does not change them.",
    prompt: "Initialize this folder, then run git status.",
    setup: empty,
    rules: [{ type: "initialized" }, { type: "ran", pattern: "(^|[;&]|&&)\\s*git\\s+status\\b" }],
    hints: ["git init creates .git.", "Then look, don't change anything: git status."],
    answer: {
      commands: ["git init", "git status"],
      explanation: "The folder is a repository now. Status can see it, and there is nothing to commit yet.",
    },
  },
  {
    id: "git-init",
    worldId: "fundamentals",
    title: "Create a repository",
    minutes: 3,
    xp: 25,
    kind: "command",
    summary: "Turn this folder into a Git repository.",
    concept:
      "git init creates a hidden .git directory. That directory holds the object database, refs, and HEAD.\n\nHEAD is a pointer to where you are checked out. On a brand new repository it names the branch main, but that branch does not exist until the first commit.",
    prompt: "Initialize a Git repository in this folder.",
    steps: ["Run the command that creates .git."],
    setup: empty,
    rules: [{ type: "initialized" }],
    hints: ["You do not need a file yet.", "The command is two words: git and init."],
    answer: {
      commands: ["git init"],
      explanation: "git init creates .git and points HEAD at the unborn branch main.",
    },
  },
  {
    id: "untracked-file",
    worldId: "fundamentals",
    title: "An untracked file",
    minutes: 4,
    xp: 25,
    kind: "command",
    summary: "Git ignores new files until you introduce them.",
    concept:
      "A file Git has never been asked to track is untracked. It is in the working tree only.\n\ngit status compares the working tree, the index, and HEAD, then prints the difference. It does not change anything.",
    prompt: "Create a file named hello.txt and leave it untracked.",
    steps: ["Create hello.txt.", "Do not run git add."],
    setup: { commands: ["git init"] },
    rules: [
      { type: "file_exists", path: "hello.txt" },
      { type: "status", path: "hello.txt", status: "untracked" },
    ],
    hints: ["touch creates an empty file.", "printf 'hello\\n' > hello.txt writes one too."],
    answer: {
      commands: ["touch hello.txt"],
      explanation: "The file exists only in the working tree, so Git lists it as untracked.",
    },
  },
  {
    id: "stage-file",
    worldId: "fundamentals",
    title: "Stage a snapshot",
    minutes: 4,
    xp: 30,
    kind: "command",
    summary: "Copy hello.txt into the staging area without committing.",
    concept:
      "The staging area, also called the index, is the exact snapshot your next commit will save. You can edit ten files and stage only two.\n\ngit add hello.txt hashes the file and records that hash in the index. The working tree file stays where it is.",
    prompt: "Stage hello.txt. Do not commit yet.",
    setup: { commands: ["git init", "printf 'hello\\n' > hello.txt"] },
    rules: [{ type: "status", path: "hello.txt", status: "staged" }],
    hints: ["Staging is git add, not git commit.", "Name the file: git add hello.txt"],
    answer: {
      commands: ["git add hello.txt"],
      explanation: "git add copied the working tree version into the index. History is unchanged until commit.",
    },
  },
  {
    id: "first-commit",
    worldId: "fundamentals",
    title: "Make the first commit",
    minutes: 5,
    xp: 40,
    kind: "command",
    summary: "Save README.md as a real snapshot.",
    concept:
      "A commit stores a tree of file contents, the author, a message, and parent commits. The first commit has no parent.\n\nThe message should say why the snapshot exists. GitQuest requires -m so the message is visible in the terminal instead of an editor.",
    prompt: "Stage README.md and commit it. The message must include the word Initial.",
    steps: ["Stage README.md.", "Commit with a message that contains Initial."],
    setup: { commands: ["git init", "printf '# GitQuest\\n' > README.md"] },
    rules: [
      { type: "message", text: "Initial" },
      { type: "head_contains", path: "README.md", text: "GitQuest" },
      { type: "clean" },
    ],
    hints: ["git add then git commit. Order matters.", "git commit -m \"Initial commit\""],
    answer: {
      commands: ["git add README.md", 'git commit -m "Initial commit"'],
      explanation: "The branch main was born pointing at this commit, and HEAD follows main.",
    },
  },
  {
    id: "read-log",
    worldId: "fundamentals",
    title: "Read the history",
    minutes: 3,
    xp: 20,
    kind: "command",
    summary: "Walk backward from HEAD with git log.",
    concept:
      "git log starts at HEAD and follows parent links. It does not change the repository.\n\n--oneline prints a short id and the subject. Decorations such as HEAD -> main show which refs point at a commit. The id is the start of a SHA-1 of the commit object — the same contents always hash to the same id.",
    prompt: "Run git log so you can see the commit you already have. --oneline is optional.",
    setup: {
      commands: ["git init", "printf '# GitQuest\\n' > README.md", "git add README.md", 'git commit -m "Initial commit"'],
    },
    rules: [{ type: "ran", pattern: "(^|[;&]|&&)\\s*git\\s+log\\b" }],
    hints: ["The command starts with git log.", "git log --oneline --decorate is a useful form."],
    answer: {
      commands: ["git log --oneline"],
      explanation: "You listed history. HEAD -> main marks the commit your branch currently names.",
    },
  },
  {
    id: "see-diff",
    worldId: "fundamentals",
    title: "See an unstaged diff",
    minutes: 4,
    xp: 25,
    kind: "command",
    summary: "Read the patch between the working tree and the index.",
    concept:
      "git diff with no arguments compares the working tree to the index. Those are edits you have not staged.\n\ngit diff --staged compares the index to HEAD: what the next commit would record. Same colors, different question.",
    prompt: "README.md was edited after the commit. Show the unstaged patch with git diff (not --staged).",
    setup: {
      commands: [
        "git init",
        "printf '# GitQuest\\n' > README.md",
        "git add README.md",
        'git commit -m "Initial commit"',
        "printf '# GitQuest\\nEdited.\\n' > README.md",
      ],
    },
    rules: [{ type: "ran", pattern: "(^|[;&]|&&)\\s*git\\s+diff\\s*$" }],
    hints: ["Do not pass --staged.", "The command is exactly git diff."],
    answer: {
      commands: ["git diff"],
      explanation: "Lines added since the index are the unstaged edit. The commit is unchanged.",
    },
  },
  {
    id: "gitignore",
    worldId: "fundamentals",
    title: "Ignore noise",
    minutes: 5,
    xp: 35,
    kind: "command",
    summary: "Stop debug.log from showing up as untracked.",
    concept:
      ".gitignore is an ordinary file of patterns. Untracked files that match are hidden from git status.\n\nIgnore rules do not untrack a file that is already committed. They only apply to files Git is not tracking yet. *.log matches debug.log in any directory.",
    prompt: "Create a .gitignore that ignores every .log file. Leave debug.log on disk, untracked and ignored.",
    setup: {
      commands: ["git init", "printf 'noise\\n' > debug.log", "printf 'keep\\n' > keep.txt", "git add keep.txt", 'git commit -m "Keep the notes"'],
    },
    rules: [
      { type: "file_exists", path: ".gitignore" },
      { type: "status", path: "debug.log", status: "ignored" },
    ],
    hints: ["The pattern is *.log", "printf '*.log\\n' > .gitignore"],
    answer: {
      commands: ["printf '*.log\\n' > .gitignore"],
      explanation: "debug.log is still on disk, but status no longer offers it as something to commit.",
    },
  },
  {
    id: "three-areas",
    worldId: "fundamentals",
    title: "Leave a change staged",
    minutes: 4,
    xp: 25,
    kind: "command",
    summary: "Put hello.txt in the index and stop before commit.",
    concept:
      "Say the three areas once: working tree, staging area, commit history.\n\nA clean status means all three agree. A modified file means the working tree disagrees with the index. A staged file means the index disagrees with HEAD. This drill stops in the middle on purpose.",
    prompt: "Stage hello.txt. Do not commit. The change should sit in the index, and history should stay empty.",
    setup: { commands: ["git init", "printf 'hello\\n' > hello.txt"] },
    rules: [
      { type: "status", path: "hello.txt", status: "staged" },
      { type: "commits", count: 0 },
    ],
    hints: ["git add moves a change into the index, not into history.", "Stop after git add hello.txt."],
    answer: {
      commands: ["git add hello.txt"],
      explanation: "hello.txt is staged. There is still no commit, so the graph stays empty.",
    },
  },
  {
    id: "boss-snapshot",
    worldId: "fundamentals",
    title: "Boss: first snapshot",
    minutes: 6,
    xp: 80,
    kind: "boss",
    summary: "From an empty folder to a clean commit, without a walkthrough.",
    concept: "Combine init, a working tree file, the index, and a commit. The graph should show one node and the file tree should go quiet.",
    prompt: "Create notes.txt containing the word quest, and commit it. The message must contain notes. Finish with a clean working tree.",
    steps: ["Initialize the repository.", "Create notes.txt with the word quest in it.", "Stage and commit it."],
    setup: empty,
    rules: [
      { type: "initialized" },
      { type: "head_contains", path: "notes.txt", text: "quest" },
      { type: "message", text: "notes" },
      { type: "clean" },
    ],
    hints: ["Four ideas: init, create, add, commit.", "printf 'quest\\n' > notes.txt"],
    answer: {
      commands: ["git init", "printf 'quest\\n' > notes.txt", "git add notes.txt", 'git commit -m "Add notes"'],
      explanation: "One commit now points at a tree that contains notes.txt. main and HEAD both name that commit.",
    },
  },
  {
    id: "branch-label",
    worldId: "branching",
    title: "A branch is a label",
    minutes: 4,
    xp: 30,
    kind: "command",
    summary: "Create feature/login without leaving main.",
    concept:
      "A branch is not a copy of the folder. It is a name that points at a commit. git branch feature/login writes that name next to the current commit.\n\nHEAD stays on main. New commits will still move main until you switch.",
    prompt: "Create a branch named feature/login, and stay on main.",
    setup: {
      commands: ["git init", "printf 'home\\n' > app.txt", "git add app.txt", 'git commit -m "Home page"'],
    },
    rules: [
      { type: "branch", name: "feature/login" },
      { type: "head", name: "main" },
    ],
    hints: ["git branch creates. git switch moves.", "Do not pass -c. That also switches."],
    answer: {
      commands: ["git branch feature/login"],
      explanation: "feature/login and main point at the same commit. Only HEAD's branch changes when you switch.",
    },
  },
  {
    id: "switch-create",
    worldId: "branching",
    title: "Create and switch",
    minutes: 4,
    xp: 35,
    kind: "command",
    summary: "Point HEAD at a new branch in one command.",
    concept:
      "git switch -c fix/header creates the branch and moves HEAD onto it. git checkout -b fix/header is the older spelling of the same operation.\n\nThe prompt in the terminal shows the branch HEAD is using. Watch it change.",
    prompt: "Create branch fix/header and switch onto it.",
    setup: {
      commands: ["git init", "printf 'home\\n' > app.txt", "git add app.txt", 'git commit -m "Home page"'],
    },
    rules: [{ type: "head", name: "fix/header" }],
    hints: ["git switch -c needs a name.", "git checkout -b fix/header also works."],
    answer: {
      commands: ["git switch -c fix/header"],
      explanation: "HEAD now names fix/header. The next commit will move that label, not main.",
    },
  },
  {
    id: "commit-on-branch",
    worldId: "branching",
    title: "Commit on the branch",
    minutes: 5,
    xp: 40,
    kind: "command",
    summary: "Move only feature/login.",
    concept:
      "When you commit, Git moves the branch HEAD is attached to. Other branches stay where they are.\n\nThat is the whole trick of branching: two labels, two snapshots, one shared parent.",
    prompt: "You are on feature/login. Change app.txt so it contains the word login, and commit. main must keep the old contents.",
    setup: {
      commands: [
        "git init",
        "printf 'home\\n' > app.txt",
        "git add app.txt",
        'git commit -m "Home page"',
        "git switch -c feature/login",
      ],
    },
    rules: [
      { type: "head", name: "feature/login" },
      { type: "head_contains", path: "app.txt", text: "login" },
      { type: "ref_lacks", ref: "main", path: "app.txt", text: "login" },
      { type: "commits_at_least", count: 2 },
    ],
    hints: ["Edit the file, then add and commit.", "printf 'home\\nlogin\\n' > app.txt"],
    answer: {
      commands: ["printf 'home\\nlogin\\n' > app.txt", "git add app.txt", 'git commit -m "Add login"'],
      explanation: "feature/login moved forward one commit. main still points at Home page.",
    },
  },
  {
    id: "fast-forward",
    worldId: "branching",
    title: "Fast-forward main",
    minutes: 5,
    xp: 40,
    kind: "command",
    summary: "Slide main up to feature/login.",
    concept:
      "If the branch you are on is a direct ancestor of the branch you merge, Git does not need a merge commit. It fast-forwards: it moves your branch pointer to the other commit.\n\nHistory stays a straight line. That is why the graph gains no new node.",
    prompt: "You are on main. Merge feature/login so main points at the same commit. It should fast-forward.",
    setup: {
      commands: [
        "git init",
        "printf 'home\\n' > app.txt",
        "git add app.txt",
        'git commit -m "Home page"',
        "git switch -c feature/login",
        "printf 'home\\nlogin\\n' > app.txt",
        "git add app.txt",
        'git commit -m "Add login"',
        "git switch main",
      ],
    },
    rules: [
      { type: "head", name: "main" },
      { type: "head_contains", path: "app.txt", text: "login" },
      { type: "commits", count: 2 },
    ],
    hints: ["You are already on main.", "git merge feature/login"],
    answer: {
      commands: ["git merge feature/login"],
      explanation: "main moved to the feature commit. No merge commit was created because main had no unique work.",
    },
  },
  {
    id: "merge-conflict",
    worldId: "branching",
    title: "Resolve a conflict",
    minutes: 8,
    xp: 80,
    kind: "command",
    summary: "Both branches edited the same lines.",
    concept:
      "When both sides change the same lines, Git stops and writes conflict markers into the file:\n\n<<<<<<< HEAD is your current branch.\n=======\n>>>>>>> feature is the branch you merged.\n\nEdit the file until only the text you want remains, git add it, then git commit. That commit has two parents — a real merge commit.",
    prompt: "Merge feature into main. Keep both \"main line\" and \"feature line\" in app.txt, then finish the merge commit.",
    steps: ["Run the merge.", "Edit app.txt so both lines remain and the markers are gone.", "Stage app.txt and commit."],
    setup: {
      commands: [
        "git init",
        "printf 'title\\n' > app.txt",
        "git add app.txt",
        'git commit -m "base"',
        "git switch -c feature",
        "printf 'title\\nfeature line\\n' > app.txt",
        "git add app.txt",
        'git commit -m "feature"',
        "git switch main",
        "printf 'title\\nmain line\\n' > app.txt",
        "git add app.txt",
        'git commit -m "main"',
      ],
    },
    rules: [
      { type: "not_merging" },
      { type: "head", name: "main" },
      { type: "head_contains", path: "app.txt", text: "main line" },
      { type: "head_contains", path: "app.txt", text: "feature line" },
      { type: "parents", count: 2 },
    ],
    hints: [
      "git merge feature will stop on purpose.",
      "The markers must be deleted before git add will accept the file.",
      "After add, git commit finishes the merge. A message is optional during a merge.",
    ],
    answer: {
      commands: [
        "git merge feature",
        "printf 'title\\nmain line\\nfeature line\\n' > app.txt",
        "git add app.txt",
        'git commit -m "Merge branch \'feature\'"',
      ],
      explanation: "HEAD is a merge commit. Both histories are still reachable through its two parents.",
    },
  },
  {
    id: "delete-branch",
    worldId: "branching",
    title: "Delete a merged branch",
    minutes: 3,
    xp: 25,
    kind: "command",
    summary: "Remove a label you no longer need.",
    concept:
      "Deleting a branch deletes the label, not the commits. If another ref can still reach them, they stay.\n\ngit branch -d refuses when the branch is not merged, so you do not throw away unique work by mistake. -D forces it. You cannot delete the branch you have checked out.",
    prompt: "Delete the merged branch feature/login. Stay on main.",
    setup: {
      commands: [
        "git init",
        "printf 'a\\n' > a.txt",
        "git add a.txt",
        'git commit -m "base"',
        "git switch -c feature/login",
        "printf 'b\\n' > a.txt",
        "git add a.txt",
        'git commit -m "feature"',
        "git switch main",
        "git merge feature/login",
      ],
    },
    rules: [
      { type: "no_branch", name: "feature/login" },
      { type: "head", name: "main" },
    ],
    hints: ["-d means delete, and it only works if the branch is merged.", "git branch -d feature/login"],
    answer: {
      commands: ["git branch -d feature/login"],
      explanation: "The label is gone. main still points at the same commit, so nothing in history disappeared.",
    },
  },
  {
    id: "restore-file",
    worldId: "history",
    title: "Discard an edit",
    minutes: 4,
    xp: 30,
    kind: "command",
    summary: "Put guide.md back to the committed version.",
    concept:
      "git restore guide.md copies the index version back over the working tree file. Unstaged edits to that file disappear.\n\ngit restore --staged guide.md does the opposite direction: it resets the index to HEAD and leaves your working tree file alone.",
    prompt: "guide.md has an uncommitted edit. Discard it so the file matches the commit again and the tree is clean.",
    setup: {
      commands: [
        "git init",
        "printf 'stable\\n' > guide.md",
        "git add guide.md",
        'git commit -m "Write the guide"',
        "printf 'stable\\nwip\\n' > guide.md",
      ],
    },
    rules: [
      { type: "file_equals", path: "guide.md", text: "stable\n" },
      { type: "clean" },
    ],
    hints: ["You do not want reset of the whole branch.", "git restore guide.md"],
    answer: {
      commands: ["git restore guide.md"],
      explanation: "The working tree copy was replaced by the staged version, which already matched HEAD.",
    },
  },
  {
    id: "reset-mixed",
    worldId: "history",
    title: "Mixed reset",
    minutes: 6,
    xp: 45,
    kind: "command",
    summary: "Undo the commit, keep the edits unstaged.",
    concept:
      "git reset moves a branch pointer. The mode decides what happens to the other two areas.\n\n--soft moves only the branch. The index still holds the undone commit, so the changes look staged.\n\n--mixed, the default, moves the branch and resets the index. The working tree stays, so the changes look unstaged.\n\n--hard moves all three. Uncommitted work is discarded.",
    prompt: "Undo the latest commit with a mixed reset. History should have one commit again, and notes.txt should still contain \"two\" as an unstaged edit.",
    setup: {
      commands: [
        "git init",
        "printf 'one\\n' > notes.txt",
        "git add notes.txt",
        'git commit -m "first"',
        "printf 'two\\n' > notes.txt",
        "git add notes.txt",
        'git commit -m "oops"',
      ],
    },
    rules: [
      { type: "commits", count: 1 },
      { type: "file_equals", path: "notes.txt", text: "two\n" },
      { type: "status", path: "notes.txt", status: "modified" },
    ],
    hints: ["HEAD~1 means the parent of HEAD.", "git reset HEAD~1 is mixed by default. Do not pass --hard."],
    answer: {
      commands: ["git reset HEAD~1"],
      explanation: "main moved back one commit. The index matches that older snapshot, and the working tree still says two.",
    },
  },
  {
    id: "revert-commit",
    worldId: "history",
    title: "Revert without erasing",
    minutes: 5,
    xp: 45,
    kind: "command",
    summary: "Add a new commit that undoes the bad one.",
    concept:
      "reset rewrites where the branch points. That is fine locally, and painful if anyone else already fetched the commit.\n\ngit revert writes a new commit that is the inverse of an old one. The bad commit stays in git log, and the files read as they did before it.",
    prompt: "Revert the latest commit so banner.txt contains good again. The bad commit must remain in history.",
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
    rules: [
      { type: "head_equals", path: "banner.txt", text: "good\n" },
      { type: "commits_at_least", count: 3 },
      { type: "log_has", text: "bad banner" },
      { type: "clean" },
    ],
    hints: ["Do not reset. Revert.", "git revert HEAD"],
    answer: {
      commands: ["git revert HEAD"],
      explanation: "A third commit undoes the second. git log still shows the bad banner, which is the point.",
    },
  },
  {
    id: "read-reflog",
    worldId: "history",
    title: "Where HEAD has been",
    minutes: 3,
    xp: 20,
    kind: "command",
    summary: "Open the reflog.",
    concept:
      "The reflog records movements of HEAD: commits, checkouts, resets. It is local and temporary, which makes it the tool you use after a reset moved a branch away from a commit you still want.\n\nIf you can see the old id in the reflog, you can create a branch there before it expires.",
    prompt: "Run git reflog and read where HEAD has been in this repository.",
    setup: {
      commands: ["git init", "printf 'a\\n' > a.txt", "git add a.txt", 'git commit -m "one"', "printf 'b\\n' > a.txt", "git add a.txt", 'git commit -m "two"'],
    },
    rules: [{ type: "ran", pattern: "(^|[;&]|&&)\\s*git\\s+reflog\\b" }],
    hints: ["It is a single Git command.", "git reflog"],
    answer: {
      commands: ["git reflog"],
      explanation: "Each line is a previous position of HEAD, newest first. This is how you recover from a reset.",
    },
  },
  {
    id: "push-origin",
    worldId: "remotes",
    title: "Push to a simulated origin",
    minutes: 6,
    xp: 50,
    kind: "command",
    summary: "Publish main without leaving the browser.",
    concept:
      "A remote is a nickname for another repository. This course simulates origin at /remotes/origin.git, so push, fetch, and pull behave like Git without an account.\n\ngit remote add origin <url> records the nickname. git push -u origin main copies commits and remembers that main tracks origin/main. -u sets the upstream.",
    prompt: "Add a remote named origin at /remotes/origin.git, then push main and set the upstream.",
    steps: ["git remote add origin /remotes/origin.git", "git push -u origin main"],
    setup: {
      commands: ["git init", "printf '# Quest\\n' > README.md", "git add README.md", 'git commit -m "Initial"'],
      catalog: { url: "/remotes/origin.git", commands: ["git init"] },
    },
    rules: [
      { type: "remote", name: "origin" },
      { type: "remote_matches_head", remote: "origin", branch: "main" },
    ],
    hints: ["The URL is /remotes/origin.git", "git push -u origin main both publishes and sets tracking."],
    answer: {
      commands: ["git remote add origin /remotes/origin.git", "git push -u origin main"],
      explanation: "origin/main now points at your commit. Later git push and git pull know where to go.",
    },
  },
  {
    id: "fetch-only",
    worldId: "remotes",
    title: "Fetch does not merge",
    minutes: 5,
    xp: 40,
    kind: "command",
    summary: "Download origin/main and leave your branch alone.",
    concept:
      "git fetch copies new commits and moves the remote-tracking refs, such as origin/main. Your branch main does not move.\n\nThat is why status can say you are behind: your main and origin/main are different labels, and fetch only updated the remote one.",
    prompt: "Fetch from origin. Your README.md must stay \"a\" — do not merge or pull.",
    setup: {
      commands: ["git init", "printf 'a\\n' > README.md", "git add README.md", 'git commit -m "A"'],
      remote: {
        name: "origin",
        url: "/remotes/origin.git",
        track: false,
        commands: [
          "git init",
          "printf 'a\\n' > README.md",
          "git add README.md",
          'git commit -m "A"',
          "printf 'b\\n' > README.md",
          "git add README.md",
          'git commit -m "B"',
        ],
      },
    },
    rules: [
      { type: "tracking_matches_remote", remote: "origin", branch: "main" },
      { type: "head_equals", path: "README.md", text: "a\n" },
    ],
    hints: ["fetch, not pull.", "git fetch origin"],
    answer: {
      commands: ["git fetch origin"],
      explanation: "origin/main moved to the new commit. Your main, and the file you have checked out, stayed on A.",
    },
  },
  {
    id: "pull-update",
    worldId: "remotes",
    title: "Pull is fetch plus integrate",
    minutes: 5,
    xp: 40,
    kind: "command",
    summary: "Update main with the commit origin already has.",
    concept:
      "git pull runs fetch, then integrates the remote branch into yours. When you have no unique commits, that integration is a fast-forward.\n\nIf both sides had unique commits, pull would merge and might conflict. That is the same merge you already practiced, just triggered by pull.",
    prompt: "Your branch is behind origin/main. Update it with git pull so README.md becomes \"b\".",
    setup: {
      commands: ["git init", "printf 'a\\n' > README.md", "git add README.md", 'git commit -m "A"'],
      remote: {
        name: "origin",
        url: "/remotes/origin.git",
        track: true,
        commands: [
          "git init",
          "printf 'a\\n' > README.md",
          "git add README.md",
          'git commit -m "A"',
          "printf 'b\\n' > README.md",
          "git add README.md",
          'git commit -m "B"',
        ],
      },
    },
    rules: [
      { type: "head_equals", path: "README.md", text: "b\n" },
      { type: "clean" },
    ],
    hints: ["One command integrates a fast-forward.", "git pull"],
    answer: {
      commands: ["git pull"],
      explanation: "Fetch found one new commit and the merge fast-forwarded main to it.",
    },
  },
  {
    id: "stash-wip",
    worldId: "ship",
    title: "Stash the work in progress",
    minutes: 4,
    xp: 35,
    kind: "command",
    summary: "Park tracked edits without committing them.",
    concept:
      "git stash takes tracked changes out of the working tree and the index and pushes them onto a stack. The commit history does not grow.\n\ngit stash pop puts the newest entry back. Use this when you need a clean tree to switch branches, but the work is not ready to commit.",
    prompt: "Stash the edit to app.txt so the working tree is clean.",
    setup: {
      commands: ["git init", "printf 'base\\n' > app.txt", "git add app.txt", 'git commit -m "base"', "printf 'base\\nwip\\n' > app.txt"],
    },
    rules: [
      { type: "clean" },
      { type: "stash_at_least", count: 1 },
    ],
    hints: ["You want the work saved, not committed.", "git stash"],
    answer: {
      commands: ["git stash"],
      explanation: "The WIP is on the stash stack. The working tree matches HEAD again.",
    },
  },
  {
    id: "tag-release",
    worldId: "ship",
    title: "Tag a release",
    minutes: 3,
    xp: 30,
    kind: "command",
    summary: "Name this commit v1.0.0.",
    concept:
      "A tag is a name that stays put. Branches move when you commit. Tags do not.\n\nA lightweight tag is just a ref pointing at a commit. An annotated tag (git tag -a v1.0.0 -m \"...\") is its own object with a message. Releases usually use annotated tags. This lesson asks for the lightweight form.",
    prompt: "Create a lightweight tag named v1.0.0 on the current commit.",
    setup: {
      commands: ["git init", "printf '1.0.0\\n' > VERSION", "git add VERSION", 'git commit -m "Release candidate"'],
    },
    rules: [{ type: "tag", name: "v1.0.0" }],
    hints: ["git tag takes the name.", "git tag v1.0.0"],
    answer: {
      commands: ["git tag v1.0.0"],
      explanation: "v1.0.0 and main point at the same commit. The next commit will move main and leave the tag.",
    },
  },
  {
    id: "boss-ship",
    worldId: "ship",
    title: "Boss: ship the hotfix",
    minutes: 8,
    xp: 100,
    kind: "boss",
    summary: "Branch, fix, merge, and tag a release.",
    concept:
      "This is the small version of a production fix: do the work on a branch, land it on main, and pin the result with a tag so you can find that exact snapshot later.",
    prompt: "version.txt says 1.0.0-broken. Ship 1.0.1 on main and tag it v1.0.1.",
    steps: [
      "Create and switch to hotfix/version.",
      "Set version.txt to 1.0.1 and commit. The message must contain hotfix.",
      "Switch to main and merge the hotfix.",
      "Tag the result v1.0.1.",
    ],
    setup: {
      commands: ["git init", "printf '1.0.0-broken\\n' > version.txt", "git add version.txt", 'git commit -m "Broken release"'],
    },
    rules: [
      { type: "head", name: "main" },
      { type: "head_equals", path: "version.txt", text: "1.0.1\n" },
      { type: "message", text: "hotfix" },
      { type: "tag", name: "v1.0.1" },
      { type: "clean" },
    ],
    hints: [
      "git switch -c hotfix/version",
      "The file contents should be exactly 1.0.1 followed by a newline.",
      "After the merge, git tag v1.0.1 while you are on main.",
    ],
    answer: {
      commands: [
        "git switch -c hotfix/version",
        "printf '1.0.1\\n' > version.txt",
        "git add version.txt",
        'git commit -m "hotfix version"',
        "git switch main",
        "git merge hotfix/version",
        "git tag v1.0.1",
      ],
      explanation: "main and the tag v1.0.1 name the fixed snapshot. The hotfix branch is the line of work that got you there.",
    },
  },
];

export const SCENARIOS: { id: string; title: string; detail: string; setup: SetupSpec }[] = [
  { id: "blank", title: "Empty folder", detail: "No repository yet.", setup: { commands: [] } },
  { id: "fresh", title: "Just initialized", detail: "git init has been run.", setup: { commands: ["git init"] } },
  {
    id: "committed",
    title: "One commit",
    detail: "README is already history.",
    setup: { commands: ["git init", "printf '# Notes\\n' > README.md", "git add README.md", 'git commit -m "Initial commit"'] },
  },
  {
    id: "branches",
    title: "Two branches",
    detail: "feature/login is one commit ahead. You are on main.",
    setup: {
      commands: [
        "git init",
        "printf 'home\\n' > app.txt",
        "git add app.txt",
        'git commit -m "Home"',
        "git switch -c feature/login",
        "printf 'home\\nlogin\\n' > app.txt",
        "git add app.txt",
        'git commit -m "Login"',
        "git switch main",
      ],
    },
  },
  {
    id: "conflict",
    title: "Conflict ready",
    detail: "main and feature disagree on app.txt. Try git merge feature.",
    setup: {
      commands: [
        "git init",
        "printf 'title\\n' > app.txt",
        "git add app.txt",
        'git commit -m "base"',
        "git switch -c feature",
        "printf 'title\\nfeature line\\n' > app.txt",
        "git add app.txt",
        'git commit -m "feature"',
        "git switch main",
        "printf 'title\\nmain line\\n' > app.txt",
        "git add app.txt",
        'git commit -m "main"',
      ],
    },
  },
  {
    id: "push",
    title: "Remote waiting",
    detail: "An empty origin is available at /remotes/origin.git.",
    setup: {
      commands: ["git init", "printf 'local\\n' > README.md", "git add README.md", 'git commit -m "Local"'],
      catalog: { url: "/remotes/origin.git", commands: ["git init"] },
    },
  },
  {
    id: "pull",
    title: "Origin is ahead",
    detail: "Fetch or pull to see commit B.",
    setup: {
      commands: ["git init", "printf 'a\\n' > README.md", "git add README.md", 'git commit -m "A"'],
      remote: {
        name: "origin",
        url: "/remotes/origin.git",
        track: true,
        commands: [
          "git init",
          "printf 'a\\n' > README.md",
          "git add README.md",
          'git commit -m "A"',
          "printf 'b\\n' > README.md",
          "git add README.md",
          'git commit -m "B"',
        ],
      },
    },
  },
];

export function lessonById(id: string) {
  return LESSONS.find((lesson) => lesson.id === id) ?? null;
}

export function worldOf(id: string) {
  return WORLDS.find((world) => world.id === id) ?? WORLDS[0];
}

export function lessonsIn(worldId: string) {
  return LESSONS.filter((lesson) => lesson.worldId === worldId);
}

export function nextLesson(id: string) {
  const index = LESSONS.findIndex((lesson) => lesson.id === id);
  return index >= 0 ? LESSONS[index + 1] ?? null : null;
}

export function prevLesson(id: string) {
  const index = LESSONS.findIndex((lesson) => lesson.id === id);
  return index > 0 ? LESSONS[index - 1] : null;
}

export const ACHIEVEMENTS: { id: string; title: string; detail: string; lessonId: string }[] = [
  { id: "first-commit", title: "First commit", detail: "Saved a snapshot on purpose.", lessonId: "first-commit" },
  { id: "branch-builder", title: "Branch builder", detail: "Created a branch and moved HEAD onto it.", lessonId: "switch-create" },
  { id: "merge-master", title: "Fast-forward", detail: "Slid a branch forward without a merge commit.", lessonId: "fast-forward" },
  { id: "conflict-solver", title: "Conflict solver", detail: "Finished a merge that had two parents.", lessonId: "merge-conflict" },
  { id: "historian", title: "Historian", detail: "Reverted a commit without erasing it.", lessonId: "revert-commit" },
  { id: "remote-runner", title: "Remote runner", detail: "Integrated a simulated origin.", lessonId: "pull-update" },
  { id: "stash-saver", title: "Stash saver", detail: "Parked work without committing it.", lessonId: "stash-wip" },
  { id: "release-tag", title: "Release tag", detail: "Pinned a commit with a tag.", lessonId: "tag-release" },
];
