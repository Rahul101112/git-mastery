import { sha1 } from "./sha1";

export type Obj =
  | { type: "blob"; content: string }
  | { type: "tree"; entries: { mode: string; name: string; hash: string }[] }
  | { type: "commit"; tree: string; parents: string[]; author: string; message: string; time: number }
  | { type: "tag"; target: string; name: string; message: string; tagger: string; time: number };

export interface RemoteRepo {
  url: string;
  objects: Record<string, Obj>;
  refs: Record<string, string>;
}

export interface StashEntry {
  message: string;
  files: Record<string, string>;
  index: Record<string, string>;
  head: string | null;
}

export interface Backup {
  files: Record<string, string>;
  index: Record<string, string>;
  dirs: string[];
  head: { type: "branch"; name: string } | { type: "detached"; sha: string };
  branch: string | null;
  branchSha: string | null;
}

export interface RebaseTodo {
  action: "pick" | "squash" | "fixup" | "reword" | "drop";
  sha: string;
  message: string;
}

export interface RebaseState {
  onto: string;
  branch: string | null;
  todo: RebaseTodo[];
  cursor: number;
  backup: Backup;
  conflict: boolean;
  pendingMessage: string | null;
  started: boolean;
}

export interface CherryState {
  queue: { sha: string; message: string }[];
  backup: Backup;
  conflict: boolean;
  pendingMessage: string | null;
}

export interface BisectState {
  good: string | null;
  bad: string | null;
  backup: Backup;
  done: boolean;
}

export interface Repo {
  initialized: boolean;
  files: Record<string, string>;
  dirs: string[];
  index: Record<string, string>;
  objects: Record<string, Obj>;
  refs: Record<string, string>;
  head: { type: "branch"; name: string } | { type: "detached"; sha: string };
  config: { name: string; email: string };
  stash: StashEntry[];
  reflog: { sha: string; action: string }[];
  remotes: Record<string, RemoteRepo>;
  upstream: Record<string, { remote: string; branch: string }>;
  conflicts: string[];
  merging: null | { branch: string; sha: string };
  mergeBackup: null | {
    files: Record<string, string>;
    index: Record<string, string>;
    dirs: string[];
  };
  catalog: Record<string, RemoteRepo>;
  clock: number;
  aliases: Record<string, string>;
  hooks: Record<string, string>;
  worktrees: { path: string; branch: string; sha: string }[];
  submodules: { path: string; url: string }[];
  rebase: RebaseState | null;
  cherry: CherryState | null;
  bisect: BisectState | null;
  lost: Record<string, string[]>;
  origHead: string | null;
}

export interface Change {
  path: string;
  staged: " " | "A" | "M" | "D" | "U" | "?";
  work: " " | "M" | "D" | "U" | "?";
}

export interface SnapCommit {
  sha: string;
  short: string;
  message: string;
  parents: string[];
  author: string;
  time: number;
  refs: string[];
}

export interface SnapBranch {
  name: string;
  sha: string;
  current: boolean;
  remote: boolean;
  upstream?: string;
}

export type FileVisual = "clean" | "untracked" | "modified" | "staged" | "deleted" | "conflict" | "ignored";

export interface Snapshot {
  initialized: boolean;
  branch: string | null;
  detached: boolean;
  headSha: string | null;
  merging: string | null;
  clean: boolean;
  changes: Change[];
  commits: SnapCommit[];
  branches: SnapBranch[];
  tags: { name: string; sha: string }[];
  stash: { message: string }[];
  remotes: {
    name: string;
    url: string;
    branches: { name: string; sha: string }[];
  }[];
  config: { name: string; email: string };
  conflicted: string[];
  files: { path: string; status: FileVisual }[];
  pipeline: {
    working: { path: string; label: string }[];
    staged: { path: string; label: string }[];
    committed: { path: string; label: string }[];
  };
}

export interface ExecResult {
  code: number;
  stdout: string;
  stderr: string;
  explanation: string | null;
  repo: Repo;
}

type Outcome = { code: number; stdout: string; stderr: string; explanation: string | null; persist?: boolean };

const ALLOW = new Set([
  "git", "pwd", "ls", "ll", "la", "find", "tree", "cat", "head", "tail", "printf", "echo",
  "touch", "mkdir", "cp", "mv", "rm", "sed", "help", "clear", "gh",
  "date", "whoami", "hostname", "uname", "id", "wc", "grep",
  "vi", "vim", "nano", "less", "more", "dirname", "basename", "cd", "stat", "du",
]);

const DENY = new Set([
  "curl", "wget", "nc", "netcat", "ssh", "scp", "sudo", "su", "mount", "umount",
  "systemctl", "service", "shutdown", "reboot", "iptables", "kill", "pkill",
  "chmod", "chown", "bash", "sh", "zsh", "python", "python3", "node", "npm",
]);

export function createRepo(): Repo {
  return {
    initialized: false,
    files: {},
    dirs: [],
    index: {},
    objects: {},
    refs: {},
    head: { type: "branch", name: "main" },
    config: { name: "Learner", email: "learner@gitquest.dev" },
    stash: [],
    reflog: [],
    remotes: {},
    upstream: {},
    conflicts: [],
    merging: null,
    mergeBackup: null,
    catalog: {},
    clock: 1_704_067_200,
    aliases: {},
    hooks: {},
    worktrees: [],
    submodules: [],
    rebase: null,
    cherry: null,
    bisect: null,
    lost: {},
    origHead: null,
  };
}

export function promptLabel(repo: Repo): string {
  if (!repo.initialized) return "learner@gitquest:~/repo";
  if (repo.head.type === "detached") return `learner@gitquest:~/repo (detached ${repo.head.sha.slice(0, 7)})`;
  return `learner@gitquest:~/repo [${repo.head.name}]`;
}

export function shortSha(sha: string) {
  return sha.slice(0, 7);
}

export function execute(inputRepo: Repo, raw: string): ExecResult {
  const lines = raw.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  if (lines.length === 0) {
    return { code: 0, stdout: "", stderr: "", explanation: null, repo: inputRepo };
  }
  let repo = inputRepo;
  let stdout = "";
  let stderr = "";
  let explanation: string | null = null;
  for (const line of lines) {
    const parsed = parseLine(line);
    if (parsed.error) {
      return {
        code: 1,
        stdout,
        stderr: stderr + parsed.error,
        explanation: parsed.explanation ?? null,
        repo,
      };
    }
    for (const step of parsed.steps) {
      const draft = structuredClone(repo);
      let outcome = runCommand(draft, step.argv);
      if (outcome.code === 0) {
        for (const pipe of step.pipes) {
          const piped = applyPipe(outcome.stdout, pipe);
          if (typeof piped !== "string") {
            outcome = piped;
            break;
          }
          outcome = { ...outcome, stdout: piped };
        }
      }
      if (outcome.code === 0 && step.redirect) {
        const redirected = writeRedirect(draft, step.redirect, outcome.stdout);
        if (redirected) outcome = redirected;
        else {
          outcome = {
            ...outcome,
            stdout: "",
            explanation:
              outcome.explanation ??
              `Wrote that output into ${step.redirect.path}. The file is in your working tree and is not staged yet.`,
          };
        }
      }
      stdout += outcome.stdout;
      stderr += outcome.stderr;
      if (outcome.explanation) explanation = outcome.explanation;
      if (outcome.code !== 0) {
        if (outcome.persist) repo = draft;
        if (step.cont === ";") continue;
        return { code: outcome.code, stdout, stderr, explanation, repo };
      }
      repo = draft;
    }
  }
  return { code: 0, stdout, stderr, explanation, repo };
}

export function applyCommands(repo: Repo, commands: string[]): Repo {
  let cur = repo;
  for (const command of commands) {
    const result = execute(cur, command);
    if (result.code !== 0) throw new Error(`Setup failed (${command}): ${result.stderr}`);
    cur = result.repo;
  }
  return cur;
}

export interface SetupSpec {
  commands: string[];
  remote?: { name: string; url: string; commands: string[]; track?: boolean };
  catalog?: { url: string; commands: string[] };
  files?: Record<string, string>;
  branch?: string;
  message?: string;
}

export function buildSetup(setup: SetupSpec): Repo {
  if (setup.files) return loadSnapshot(setup.files, setup.message ?? "Import repository", setup.branch ?? "main");
  let repo = applyCommands(createRepo(), setup.commands);
  if (setup.remote) {
    const remoteRepo = applyCommands(createRepo(), setup.remote.commands);
    repo = withRemote(repo, setup.remote.name, setup.remote.url, remoteRepo, !!setup.remote.track);
  }
  if (setup.catalog) {
    const remoteRepo = applyCommands(createRepo(), setup.catalog.commands);
    repo = withCatalog(repo, setup.catalog.url, remoteRepo);
  }
  return repo;
}

export function loadSnapshot(files: Record<string, string>, message: string, branch = "main"): Repo {
  let repo = execute(createRepo(), "git init").repo;
  let count = 0;
  for (const [path, content] of Object.entries(files)) {
    const norm = normalizePath(path);
    if (norm === null || norm === "" || norm === ".git" || norm.startsWith(".git/")) continue;
    if (content.includes("\0")) continue;
    repo.files[norm] = content;
    rememberDirs(repo, norm);
    count += 1;
  }
  if (count === 0) return repo;
  const added = execute(repo, "git add -A -f");
  if (added.code !== 0) throw new Error(added.stderr || "Could not stage the imported files.");
  const safe = message.replace(/["\\]/g, "").trim().slice(0, 120) || "Import repository";
  const committed = execute(added.repo, `git commit -m "${safe}"`);
  if (committed.code !== 0) throw new Error(committed.stderr || "Could not commit the imported files.");
  repo = committed.repo;
  if (branch !== "main" && validRefName(branch)) {
    const renamed = execute(repo, `git branch -m ${branch}`);
    if (renamed.code === 0) repo = renamed.repo;
  }
  return repo;
}

export function withRemote(local: Repo, name: string, url: string, remote: Repo, track: boolean): Repo {
  const repo = structuredClone(local);
  repo.remotes[name] = { url, objects: structuredClone(remote.objects), refs: structuredClone(remote.refs) };
  if (track) seedTracking(repo, name);
  return repo;
}

export function withCatalog(local: Repo, url: string, remote: Repo): Repo {
  const repo = structuredClone(local);
  repo.catalog[url] = { url, objects: structuredClone(remote.objects), refs: structuredClone(remote.refs) };
  return repo;
}

export function writeWorkFile(repo: Repo, path: string, content: string): { repo: Repo; error: string | null } {
  const next = structuredClone(repo);
  const norm = normalizePath(path);
  if (norm === null || norm === "") return { repo, error: "That path is outside the repository." };
  if (norm === ".git" || norm.startsWith(".git/")) {
    return { repo, error: "Leave .git alone — change the repository with Git commands." };
  }
  const parent = parentDir(norm);
  if (parent && !directoryExists(next, parent)) return { repo, error: `Directory ${parent} does not exist.` };
  next.files[norm] = content;
  rememberDirs(next, norm);
  return { repo: next, error: null };
}

export function resolveConflictFile(repo: Repo, path: string, mode: "ours" | "theirs" | "both"): Repo {
  const next = structuredClone(repo);
  const norm = normalizePath(path);
  if (!norm || !(norm in next.files)) return next;
  next.files[norm] = applyResolve(next.files[norm], mode);
  return next;
}

export function fileAtRev(repo: Repo, rev: string, path: string): string | null {
  const sha = rev === "HEAD" ? headSha(repo) : (repo.refs[`refs/heads/${rev}`] ?? null);
  if (!sha) return null;
  const files = flattenCommit(repo, sha);
  return path in files ? files[path] : null;
}

export function fileVersions(repo: Repo, path: string): { work: string | null; index: string | null; head: string | null } {
  const norm = normalizePath(path) ?? path;
  const head = flattenCommit(repo, headSha(repo));
  return {
    work: norm in repo.files ? repo.files[norm] : null,
    index: norm in repo.index ? blob(repo, repo.index[norm]) : null,
    head: norm in head ? head[norm] : null,
  };
}

export function snapshot(repo: Repo): Snapshot {
  const changes = repo.initialized ? computeStatus(repo) : [];
  const sha = headSha(repo);
  const commits = collectCommits(repo);
  const refLabels = labelsBySha(repo);
  const changeMap = new Map(changes.map((c) => [c.path, c]));
  const fileSet = new Set<string>([
    ...Object.keys(repo.files),
    ...changes.map((c) => c.path),
  ]);
  const files = [...fileSet]
    .filter((p) => p !== ".git" && !p.startsWith(".git/"))
    .sort()
    .map((path) => ({ path, status: visualStatus(repo, path, changeMap.get(path)) }));

  const working = changes
    .filter((c) => c.work === "?" || c.work === "M" || c.work === "D" || c.work === "U")
    .map((c) => ({ path: c.path, label: workLabel(c) }));
  const staged = changes
    .filter((c) => c.staged === "A" || c.staged === "M" || c.staged === "D" || c.staged === "U")
    .map((c) => ({ path: c.path, label: stageLabel(c) }));

  return {
    initialized: repo.initialized,
    branch: repo.initialized && repo.head.type === "branch" ? repo.head.name : null,
    detached: repo.initialized && repo.head.type === "detached",
    headSha: sha,
    merging: repo.merging?.branch ?? null,
    clean: repo.initialized && changes.length === 0 && repo.conflicts.length === 0,
    changes,
    commits: commits.map((c) => ({
      sha: c.sha,
      short: c.sha.slice(0, 7),
      message: c.message,
      parents: c.parents,
      author: c.author,
      time: c.time,
      refs: refLabels.get(c.sha) ?? [],
    })),
    branches: branchList(repo),
    tags: Object.entries(repo.refs)
      .filter(([ref]) => ref.startsWith("refs/tags/"))
      .map(([ref, target]) => ({ name: ref.slice("refs/tags/".length), sha: peel(repo, target) }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    stash: repo.stash.map((s) => ({ message: s.message })),
    remotes: Object.entries(repo.remotes).map(([name, remote]) => ({
      name,
      url: remote.url,
      branches: Object.entries(remote.refs)
        .filter(([ref]) => ref.startsWith("refs/heads/"))
        .map(([ref, branchSha]) => ({ name: ref.slice("refs/heads/".length), sha: branchSha })),
    })),
    config: repo.config,
    conflicted: [...repo.conflicts],
    files,
    pipeline: {
      working,
      staged,
      committed: commitTouch(repo, sha),
    },
  };
}

function success(stdout = "", explanation: string | null = null): Outcome {
  return {
    code: 0,
    stdout: stdout && !stdout.endsWith("\n") ? `${stdout}\n` : stdout,
    stderr: "",
    explanation,
  };
}

function fail(stderr: string, explanation: string | null = null, persist = false): Outcome {
  return {
    code: 1,
    stdout: "",
    stderr: stderr.endsWith("\n") ? stderr : `${stderr}\n`,
    explanation,
    persist,
  };
}

function headSha(repo: Repo): string | null {
  if (!repo.initialized) return null;
  if (repo.head.type === "detached") return repo.head.sha;
  return repo.refs[`refs/heads/${repo.head.name}`] ?? null;
}

function branchName(repo: Repo): string | null {
  return repo.head.type === "branch" ? repo.head.name : null;
}

function blob(repo: Repo, hash: string): string {
  const obj = repo.objects[hash];
  return obj && obj.type === "blob" ? obj.content : "";
}

function storeBlob(repo: Repo, content: string): string {
  const hash = sha1(`blob ${content.length}\0${content}`);
  if (!repo.objects[hash]) repo.objects[hash] = { type: "blob", content };
  return hash;
}

function peel(repo: Repo, hash: string): string {
  const obj = repo.objects[hash];
  if (obj?.type === "tag") return obj.target;
  return hash;
}

function flattenTree(repo: Repo, hash: string, prefix = ""): Record<string, string> {
  const obj = repo.objects[hash];
  if (!obj || obj.type !== "tree") return {};
  const out: Record<string, string> = {};
  for (const entry of obj.entries) {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.mode === "40000") Object.assign(out, flattenTree(repo, entry.hash, path));
    else out[path] = blob(repo, entry.hash);
  }
  return out;
}

function flattenCommit(repo: Repo, sha: string | null): Record<string, string> {
  if (!sha) return {};
  const obj = repo.objects[sha];
  if (!obj || obj.type !== "commit") return {};
  return flattenTree(repo, obj.tree);
}

export function remoteFile(repo: Repo, remoteName: string, branch: string, path: string): string | null {
  const remote = repo.remotes[remoteName];
  if (!remote) return null;
  const sha = remote.refs[`refs/heads/${branch}`];
  if (!sha) return null;
  const files = flattenCommit({ objects: remote.objects } as Repo, sha);
  return path in files ? files[path] : null;
}

export function listPullRequests(repo: Repo): { branch: string; sha: string }[] {
  const remote = repo.remotes.origin;
  const main = remote?.refs["refs/heads/main"];
  if (!remote || !main) return [];
  const open: { branch: string; sha: string }[] = [];
  for (const [ref, sha] of Object.entries(remote.refs)) {
    if (!ref.startsWith("refs/heads/")) continue;
    const branch = ref.slice("refs/heads/".length);
    if (branch === "main" || sha === main) continue;
    if (!reachableFromRemote(remote, main, sha)) continue;
    open.push({ branch, sha });
  }
  return open.sort((left, right) => left.branch.localeCompare(right.branch));
}

function writeTree(repo: Repo, index: Record<string, string>): string {
  type Dir = { files: Record<string, string>; sub: Record<string, Dir> };
  const root: Dir = { files: {}, sub: {} };
  for (const [path, hash] of Object.entries(index)) {
    const parts = path.split("/");
    let dir = root;
    for (let i = 0; i < parts.length - 1; i++) {
      dir.sub[parts[i]] ??= { files: {}, sub: {} };
      dir = dir.sub[parts[i]];
    }
    dir.files[parts[parts.length - 1]] = hash;
  }
  const write = (dir: Dir): string => {
    const entries: { mode: string; name: string; hash: string }[] = [];
    for (const [name, hash] of Object.entries(dir.files)) entries.push({ mode: "100644", name, hash });
    for (const [name, sub] of Object.entries(dir.sub)) entries.push({ mode: "40000", name, hash: write(sub) });
    entries.sort((a, b) => (a.name < b.name ? -1 : 1));
    const content = entries.map((e) => `${e.mode} ${e.name} ${e.hash}`).join("\n");
    const hash = sha1(`tree ${content.length}\0${content}`);
    repo.objects[hash] = { type: "tree", entries };
    return hash;
  };
  return write(root);
}

function rememberDirs(repo: Repo, filePath: string) {
  const parts = filePath.split("/");
  for (let i = 1; i < parts.length; i++) {
    const dir = parts.slice(0, i).join("/");
    if (!repo.dirs.includes(dir)) repo.dirs.push(dir);
  }
}

function dirsFromFiles(files: Record<string, string>): string[] {
  const dirs = new Set<string>();
  for (const path of Object.keys(files)) {
    const parts = path.split("/");
    for (let i = 1; i < parts.length; i++) dirs.add(parts.slice(0, i).join("/"));
  }
  return [...dirs];
}

function isDotGit(path: string) {
  return path === ".git" || path.startsWith(".git/");
}

function parentDir(path: string) {
  return path.includes("/") ? path.split("/").slice(0, -1).join("/") : "";
}

function directoryExists(repo: Repo, dir: string) {
  if (!dir) return true;
  if (repo.dirs.includes(dir)) return true;
  const prefix = `${dir}/`;
  return Object.keys(repo.files).some((file) => file.startsWith(prefix)) || repo.dirs.some((d) => d.startsWith(prefix));
}

function ignored(repo: Repo, path: string) {
  const text = repo.files[".gitignore"];
  if (!text || path === ".gitignore") return false;
  let match = false;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const neg = line.startsWith("!");
    const pat = neg ? line.slice(1) : line;
    if (matchPattern(pat, path)) match = !neg;
  }
  return match;
}

function matchPattern(pat: string, path: string) {
  const body = pat.replace(/^\//, "");
  const dirOnly = body.endsWith("/");
  const source = dirOnly ? body.slice(0, -1) : body;
  const regex = new RegExp(`^${source.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*")}$`);
  if (dirOnly) return path === source || path.startsWith(`${source}/`);
  if (source.includes("/")) return regex.test(path);
  return regex.test(path) || regex.test(path.split("/").pop() ?? path);
}

function computeStatus(repo: Repo): Change[] {
  const head = flattenCommit(repo, headSha(repo));
  const paths = new Set<string>([...Object.keys(head), ...Object.keys(repo.index), ...Object.keys(repo.files)]);
  const changes: Change[] = [];
  for (const path of [...paths].sort()) {
    if (path === ".git" || path.startsWith(".git/")) continue;
    if (repo.conflicts.includes(path)) {
      changes.push({ path, staged: "U", work: "U" });
      continue;
    }
    const inHead = path in head;
    const inIndex = path in repo.index;
    const inWork = path in repo.files;
    if (!inHead && !inIndex && inWork && ignored(repo, path)) continue;
    const indexContent = inIndex ? blob(repo, repo.index[path]) : undefined;
    const workContent = inWork ? repo.files[path] : undefined;
    if (!inIndex && !inHead && inWork) {
      changes.push({ path, staged: "?", work: "?" });
      continue;
    }
    let staged: Change["staged"] = " ";
    let work: Change["work"] = " ";
    if (!inHead && inIndex) staged = "A";
    else if (inHead && !inIndex) staged = "D";
    else if (inHead && inIndex && indexContent !== head[path]) staged = "M";
    if (inIndex && !inWork) work = "D";
    else if (inIndex && inWork && workContent !== indexContent) work = "M";
    else if (!inIndex && inWork) work = "?";
    if (staged !== " " || work !== " ") changes.push({ path, staged, work });
  }
  return changes;
}

function requireRepo(repo: Repo): Outcome | null {
  if (!repo.initialized) {
    return fail(
      "fatal: not a git repository (or any of the parent directories): .git",
      "This folder is just files. Run git init to start a repository here.",
    );
  }
  return null;
}

function logRef(repo: Repo, sha: string, action: string) {
  repo.reflog.unshift({ sha, action });
  if (repo.reflog.length > 100) repo.reflog.pop();
}

function resolveRev(repo: Repo, rev: string): string | null {
  if (!repo.initialized) return null;
  if (rev === "HEAD") return headSha(repo);
  if (rev === "ORIG_HEAD") return repo.origHead;
  const at = /^HEAD@\{(\d+)\}$/.exec(rev);
  if (at) return repo.reflog[Number(at[1])]?.sha ?? null;
  const branchAt = /^(.*)@\{(\d+)\}$/.exec(rev);
  if (branchAt) return repo.lost[branchAt[1]]?.[Number(branchAt[2])] ?? null;
  const tilde = /^(.*)~(\d+)$/.exec(rev);
  if (tilde) {
    let sha = resolveRev(repo, tilde[1]);
    let n = Number(tilde[2]);
    while (sha && n > 0) {
      const obj: Obj | undefined = repo.objects[sha];
      if (!obj || obj.type !== "commit" || obj.parents.length === 0) return null;
      sha = obj.parents[0];
      n -= 1;
    }
    return sha;
  }
  if (rev.endsWith("^") && rev.length > 1) return resolveRev(repo, `${rev.slice(0, -1)}~1`);
  if (repo.refs[`refs/heads/${rev}`]) return repo.refs[`refs/heads/${rev}`];
  if (repo.refs[`refs/tags/${rev}`]) return peel(repo, repo.refs[`refs/tags/${rev}`]);
  if (repo.refs[`refs/remotes/${rev}`]) return repo.refs[`refs/remotes/${rev}`];
  if (/^[0-9a-f]{4,40}$/.test(rev)) {
    const hits = Object.keys(repo.objects).filter((key) => key.startsWith(rev) && repo.objects[key].type === "commit");
    if (hits.length === 1) return hits[0];
  }
  return null;
}

function reachable(repo: Repo, sha: string | null): Set<string> {
  const seen = new Set<string>();
  const stack = sha ? [sha] : [];
  while (stack.length) {
    const cur = stack.pop();
    if (!cur || seen.has(cur)) continue;
    const obj = repo.objects[cur];
    if (!obj || obj.type !== "commit") continue;
    seen.add(cur);
    for (const parent of obj.parents) stack.push(parent);
  }
  return seen;
}

export function refsDiverged(repo: Repo, a: string, b: string) {
  const shaA = repo.refs[`refs/heads/${a}`];
  const shaB = repo.refs[`refs/heads/${b}`];
  if (!shaA || !shaB || shaA === shaB) return false;
  return !reachable(repo, shaA).has(shaB) && !reachable(repo, shaB).has(shaA);
}

function mergeBase(repo: Repo, a: string, b: string): string | null {
  const ancestors = reachable(repo, a);
  const queue = [b];
  const seen = new Set<string>();
  while (queue.length) {
    const cur = queue.shift();
    if (!cur || seen.has(cur)) continue;
    seen.add(cur);
    if (ancestors.has(cur)) return cur;
    const obj = repo.objects[cur];
    if (obj?.type === "commit") queue.push(...obj.parents);
  }
  return null;
}

function validRefName(name: string) {
  return (
    /^[A-Za-z0-9._\-/]+$/.test(name) &&
    !name.startsWith("/") &&
    !name.endsWith("/") &&
    !name.includes("..") &&
    !name.endsWith(".lock") &&
    name !== "HEAD"
  );
}

function hasMarkers(content: string) {
  return content.includes("<<<<<<< ") && content.includes(">>>>>>> ");
}

function applyResolve(content: string, mode: "ours" | "theirs" | "both") {
  return content.replace(/<<<<<<<[^\n]*\n([\s\S]*?)=======\n([\s\S]*?)>>>>>>>[^\n]*\n?/g, (_, ours: string, theirs: string) => {
    if (mode === "ours") return ours;
    if (mode === "theirs") return theirs;
    return ours + theirs;
  });
}

function replaceWithCommit(repo: Repo, sha: string | null) {
  const files = flattenCommit(repo, sha);
  repo.files = { ...files };
  repo.index = {};
  for (const [path, content] of Object.entries(files)) repo.index[path] = storeBlob(repo, content);
  repo.dirs = dirsFromFiles(repo.files);
  repo.conflicts = [];
}

function switchBlocked(repo: Repo, targetSha: string | null): Outcome | null {
  if (repo.merging) {
    return fail(
      "error: you are in the middle of a merge. Finish it with git commit or cancel with git merge --abort.",
      "HEAD cannot move while a merge is unfinished. Resolve and commit, or abort.",
    );
  }
  if (repo.rebase?.started) {
    return fail(
      "error: you are in the middle of a rebase. git rebase --continue after resolving, or git rebase --abort.",
      "A rebase has already started replaying commits. Finish or abort it before switching branches.",
    );
  }
  if (repo.cherry) {
    return fail("error: you are in the middle of a cherry-pick. git cherry-pick --continue or git cherry-pick --abort.");
  }
  const target = flattenCommit(repo, targetSha);
  const head = flattenCommit(repo, headSha(repo));
  for (const change of computeStatus(repo)) {
    if (change.staged === "?" || change.work === "?") {
      if (change.path in target && target[change.path] !== repo.files[change.path]) {
        return fail(
          `error: The untracked file ${change.path} would be overwritten by checkout.\nPlease move or remove it first.`,
          "Git refuses to destroy an untracked file that the branch you want also contains.",
        );
      }
      continue;
    }
    if (change.staged === " " && change.work === " ") continue;
    const current = change.path in head ? head[change.path] : null;
    const next = change.path in target ? target[change.path] : null;
    if (current !== next) {
      return fail(
        `error: Your local changes to the following files would be overwritten by checkout:\n\t${change.path}\nPlease commit your changes or stash them before you switch branches.`,
        "You have uncommitted work on a file this switch would replace. Commit it, stash it, or restore it, then try again.",
      );
    }
  }
  return null;
}

function checkoutTree(repo: Repo, targetSha: string | null) {
  const target = flattenCommit(repo, targetSha);
  const nextFiles: Record<string, string> = { ...target };
  const nextIndex: Record<string, string> = {};
  for (const [path, content] of Object.entries(target)) nextIndex[path] = storeBlob(repo, content);
  for (const change of computeStatus(repo)) {
    const dirty = change.staged !== " " || change.work !== " ";
    if (!dirty) continue;
    if ((change.staged === "?" || change.work === "?") && target[change.path] === repo.files[change.path]) continue;
    if (change.path in repo.files) nextFiles[change.path] = repo.files[change.path];
    else delete nextFiles[change.path];
    if (change.path in repo.index) nextIndex[change.path] = repo.index[change.path];
    else delete nextIndex[change.path];
  }
  repo.files = nextFiles;
  repo.index = nextIndex;
  repo.dirs = dirsFromFiles(repo.files);
}

function moveBranchTo(repo: Repo, sha: string) {
  if (repo.head.type === "detached") repo.head = { type: "detached", sha };
  else repo.refs[`refs/heads/${repo.head.name}`] = sha;
}

function aheadBehind(repo: Repo, local: string, remote: string) {
  const left = reachable(repo, local);
  const right = reachable(repo, remote);
  let ahead = 0;
  let behind = 0;
  for (const sha of left) if (!right.has(sha)) ahead += 1;
  for (const sha of right) if (!left.has(sha)) behind += 1;
  return { ahead, behind };
}

function copyObjects(from: Record<string, Obj>, sha: string, into: Record<string, Obj>, seen = new Set<string>()) {
  if (!sha || seen.has(sha) || into[sha]) {
    seen.add(sha);
    if (into[sha] && seen.has(sha)) return;
  }
  const obj = from[sha];
  if (!obj || seen.has(sha)) return;
  seen.add(sha);
  into[sha] = obj;
  if (obj.type === "commit") {
    copyObjects(from, obj.tree, into, seen);
    for (const parent of obj.parents) copyObjects(from, parent, into, seen);
  } else if (obj.type === "tree") {
    for (const entry of obj.entries) copyObjects(from, entry.hash, into, seen);
  } else if (obj.type === "tag") copyObjects(from, obj.target, into, seen);
}

function seedTracking(repo: Repo, remoteName: string) {
  const remote = repo.remotes[remoteName];
  if (!remote) return;
  for (const [ref, sha] of Object.entries(remote.refs)) {
    if (!ref.startsWith("refs/heads/")) continue;
    const branch = ref.slice("refs/heads/".length);
    copyObjects(remote.objects, sha, repo.objects);
    repo.refs[`refs/remotes/${remoteName}/${branch}`] = sha;
    if (repo.refs[`refs/heads/${branch}`]) repo.upstream[branch] = { remote: remoteName, branch };
  }
}

function firstLine(message: string) {
  return message.split("\n")[0] ?? message;
}

function runCommand(repo: Repo, argv: { text: string; quoted: boolean }[]): Outcome {
  const words = expandGlobs(repo, argv);
  if (words.length === 0) return success();
  const bin = words[0];
  if (DENY.has(bin)) {
    return fail(
      `command not allowed: ${bin}`,
      "GitQuest only runs a small set of file and Git commands so the sandbox stays safe.",
    );
  }
  if (!ALLOW.has(bin)) {
    return fail(
      `command not found: ${bin}`,
      "Try git, or a file command such as ls, ll, cat, touch, mkdir, printf, date, vi, mv, cp, or rm.",
    );
  }
  const args = words.slice(1);
  switch (bin) {
    case "help":
      return success(HELP, "These are the commands this sandbox can run.");
    case "clear":
      return success("", null);
    case "pwd":
      return success("/home/learner/repo", "You are always inside the lesson repository.");
    case "cd":
      return cmdCd(args);
    case "date":
      return success(`${new Date().toUTCString()}\n`, "date prints the clock. It does not change the repository.");
    case "whoami":
      return success("learner\n");
    case "hostname":
      return success("gitquest\n");
    case "id":
      return success("uid=1000(learner) gid=1000(learner)\n");
    case "uname":
      return success(args.includes("-a") ? "GitQuest sandbox x86_64\n" : "GitQuest\n");
    case "echo":
      return cmdEcho(args);
    case "printf":
      return cmdPrintf(args);
    case "ls":
      return cmdLs(repo, args);
    case "ll":
    case "la":
      return cmdLs(repo, ["-la", ...args]);
    case "tree":
      return cmdTree(repo, args);
    case "find":
      return cmdFind(repo, args);
    case "cat":
    case "less":
    case "more":
      return cmdCat(repo, args);
    case "head":
    case "tail":
      return cmdHeadTail(repo, bin === "tail" ? "tail" : "head", args);
    case "wc":
      return cmdWc(repo, args);
    case "grep":
      return cmdGrep(repo, args);
    case "touch":
      return cmdTouch(repo, args);
    case "mkdir":
      return cmdMkdir(repo, args);
    case "rm":
      return cmdRm(repo, args);
    case "cp":
    case "mv":
      return cmdCopyMove(repo, bin, args);
    case "sed":
      return cmdSed(repo, args);
    case "vi":
    case "vim":
    case "nano":
      return cmdEditor(repo, bin, args);
    case "dirname":
    case "basename":
      return cmdName(bin, args);
    case "stat":
    case "du":
      return cmdStat(repo, bin, args);
    case "git":
      return cmdGit(repo, args);
    case "gh":
      return cmdGh(repo, args);
    default:
      return fail(`command not found: ${bin}`);
  }
}

const HELP = `GitQuest sandbox

File commands
  pwd  cd  ls  ll  tree  find  cat  less  head  tail  wc  grep
  echo  printf  touch  mkdir  cp  mv  rm  sed  vi  nano
  date  whoami  hostname  uname  stat  du  dirname  basename

Git commands
  git init | status | add | commit | log | show | diff
  git branch | switch | checkout | merge
  git restore | reset | revert | rm | mv
  git stash | tag | reflog | config
  git remote | fetch | pull | push | clone
  gh pr list | gh pr merge <branch>

Operators
  &&   ;   >   >>   | head   | tail

Chain example
  printf 'hello\\n' > hello.txt && git add hello.txt && git commit -m "Add hello"
`;

function cmdEcho(args: string[]): Outcome {
  let newline = true;
  const parts = [...args];
  if (parts[0] === "-n") {
    newline = false;
    parts.shift();
  }
  return success(`${parts.join(" ")}${newline ? "\n" : ""}`, null);
}

function cmdPrintf(args: string[]): Outcome {
  if (args.length === 0) return fail("printf: missing operand");
  return success(unescape(args[0]), null);
}

function unescape(value: string) {
  return value
    .replace(/\\n/g, "\n")
    .replace(/\\t/g, "\t")
    .replace(/\\r/g, "\r")
    .replace(/\\\\/g, "\\");
}

function cmdCd(args: string[]): Outcome {
  const target = args[0] ?? "~";
  if (!target || target === "~" || target === "." || target === "/home/learner/repo") {
    return success("", "This sandbox stays in ~/repo. Pass a path to ls, cat, or vi.");
  }
  return success("", `GitQuest has one working directory, ~/repo. Look inside that folder with ls ${target}.`);
}

function cmdEditor(repo: Repo, bin: string, args: string[]): Outcome {
  if (args.length === 0 || args[0].startsWith("-")) return fail(`${bin}: missing file operand`, "Try vi README.md. It opens in the editor above the prompt.");
  const path = normalizePath(args[0]);
  if (path === null || path === "") return fail(`${bin}: invalid path`);
  if (isDotGit(path)) return fail(`${bin}: refusing to edit .git`);
  const parent = parentDir(path);
  if (parent && !directoryExists(repo, parent)) return fail(`${bin}: ${args[0]}: No such file or directory`);
  if (!(path in repo.files)) repo.files[path] = "";
  rememberDirs(repo, path);
  return success("", `Opened ${path}. Edit it in the file tab, then save. Git will not stage it until you git add it.`);
}

function cmdName(bin: "dirname" | "basename", args: string[]): Outcome {
  const value = args[0];
  if (!value) return fail(`${bin}: missing operand`);
  const parts = value.replace(/\/+$/, "").split("/");
  if (bin === "basename") return success(`${parts[parts.length - 1] || value}\n`);
  parts.pop();
  return success(`${parts.join("/") || "."}\n`);
}

function cmdWc(repo: Repo, args: string[]): Outcome {
  const files = args.filter((arg) => !arg.startsWith("-"));
  if (files.length === 0) return fail("wc: missing file operand");
  const lines: string[] = [];
  for (const arg of files) {
    const path = normalizePath(arg);
    if (path === null || !(path in repo.files)) return fail(`wc: ${arg}: No such file or directory`);
    const text = repo.files[path];
    const lineCount = text === "" ? 0 : text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    lines.push(args.some((flag) => flag.includes("l") && !flag.includes("w") && !flag.includes("c")) ? `${lineCount} ${path}` : `${lineCount} ${words} ${text.length} ${path}`);
  }
  return success(lines.join("\n"));
}

function cmdGrep(repo: Repo, args: string[]): Outcome {
  let number = false;
  let insensitive = false;
  const rest: string[] = [];
  for (const arg of args) {
    if (arg === "--") continue;
    if (arg.startsWith("-") && rest.length === 0) {
      if (arg.includes("n")) number = true;
      if (arg.includes("i")) insensitive = true;
      continue;
    }
    rest.push(arg);
  }
  const pattern = rest[0];
  if (!pattern) return fail("grep: missing pattern");
  const files = rest.slice(1);
  const targets = files.length > 0 ? files : Object.keys(repo.files).sort();
  if (targets.length === 0) return fail("grep: no files to search", "Create a file first, or pass a path.");
  const needle = insensitive ? pattern.toLowerCase() : pattern;
  const hits: string[] = [];
  for (const arg of targets) {
    const path = files.length > 0 ? normalizePath(arg) : arg;
    if (path === null || !(path in repo.files)) return fail(`grep: ${arg}: No such file or directory`);
    const rows = repo.files[path].split("\n");
    rows.forEach((row, index) => {
      const hay = insensitive ? row.toLowerCase() : row;
      if (!hay.includes(needle)) return;
      const prefix = files.length === 1 && !number ? "" : `${path}:`;
      hits.push(`${prefix}${number ? `${index + 1}:` : ""}${row}`);
    });
  }
  if (hits.length === 0) return { code: 1, stdout: "", stderr: "", explanation: "grep exits 1 when nothing matches. The repository was not changed." };
  return success(`${hits.join("\n")}\n`);
}

function cmdStat(repo: Repo, bin: "stat" | "du", args: string[]): Outcome {
  const files = args.filter((arg) => !arg.startsWith("-"));
  const targets = files.length > 0 ? files : bin === "du" ? Object.keys(repo.files).sort() : [];
  if (targets.length === 0) return fail(`${bin}: missing file operand`);
  const lines: string[] = [];
  for (const arg of targets) {
    const path = normalizePath(arg);
    if (path === null || !(path in repo.files)) return fail(`${bin}: cannot stat '${arg}': No such file or directory`);
    const size = repo.files[path].length;
    lines.push(bin === "du" ? `${size}\t${path}` : `File: ${path}\nSize: ${size} bytes`);
  }
  return success(lines.join("\n"));
}

function cmdLs(repo: Repo, args: string[]): Outcome {
  const flags = args.filter((a) => a.startsWith("-"));
  const paths = args.filter((a) => !a.startsWith("-"));
  const target = paths[0] ?? ".";
  if (target === ".git" || target.startsWith(".git/") || target === "./.git") {
    return lsGit(repo, target.replace(/^\.\//, ""));
  }
  const norm = target === "." ? "" : normalizePath(target);
  if (norm === null) return fail("ls: path escapes the repository", "Stay inside ~/repo.");
  if (norm && norm in repo.files) return success(norm.split("/").pop() ?? norm);
  if (norm && !directoryExists(repo, norm)) return fail(`ls: cannot access '${target}': No such file or directory`);
  const entries = listDir(repo, norm);
  if (flags.some((f) => f.includes("l"))) {
    return success(entries.map((e) => `${e.kind === "dir" ? "d" : "-"}  ${e.name}${e.kind === "dir" ? "/" : ""}`).join("\n"));
  }
  return success(entries.map((e) => (e.kind === "dir" ? `${e.name}/` : e.name)).join("  "));
}

function lsGit(repo: Repo, path: string): Outcome {
  if (!repo.initialized) return fail("ls: cannot access '.git': No such file or directory", "git init creates the .git directory.");
  if (path === ".git") return success("HEAD  config  refs/  objects/");
  if (path === ".git/refs") return success("heads/  tags/  remotes/");
  if (path === ".git/refs/heads") {
    const names = Object.keys(repo.refs)
      .filter((ref) => ref.startsWith("refs/heads/"))
      .map((ref) => ref.slice("refs/heads/".length));
    return success(names.join("  "));
  }
  if (path === ".git/refs/tags") {
    const names = Object.keys(repo.refs)
      .filter((ref) => ref.startsWith("refs/tags/"))
      .map((ref) => ref.slice("refs/tags/".length));
    return success(names.join("  "));
  }
  return fail(`ls: cannot open '${path}'`);
}

function listDir(repo: Repo, dir: string) {
  const prefix = dir ? `${dir}/` : "";
  const names = new Map<string, "dir" | "file">();
  if (!prefix && repo.initialized) names.set(".git", "dir");
  for (const d of repo.dirs) {
    if (!d.startsWith(prefix)) continue;
    const rest = d.slice(prefix.length);
    if (!rest || rest.includes("/")) continue;
    names.set(rest, "dir");
  }
  for (const file of Object.keys(repo.files)) {
    if (!file.startsWith(prefix)) continue;
    const rest = file.slice(prefix.length);
    if (!rest) continue;
    if (rest.includes("/")) names.set(rest.split("/")[0], "dir");
    else names.set(rest, "file");
  }
  return [...names.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, kind]) => ({ name, kind }));
}

function cmdTree(repo: Repo, args: string[]): Outcome {
  const lines: string[] = ["."];
  const paths = [...repo.dirs.map((d) => `${d}/`), ...Object.keys(repo.files)].sort();
  for (const path of paths) lines.push(`└── ${path}`);
  if (args.includes("-a") && repo.initialized) lines.splice(1, 0, "└── .git/");
  return success(lines.join("\n"), "tree prints the working directory. Git status tells you which of these files are tracked.");
}

function cmdFind(repo: Repo, args: string[]): Outcome {
  const nameIdx = args.indexOf("-name");
  const pattern = nameIdx >= 0 ? args[nameIdx + 1] : null;
  let paths = Object.keys(repo.files).sort();
  if (pattern) {
    const regex = new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`);
    paths = paths.filter((p) => regex.test(p.split("/").pop() ?? p));
  }
  return success([".", ...paths].join("\n"));
}

function cmdCat(repo: Repo, args: string[]): Outcome {
  if (args.length === 0) return fail("cat: missing file operand");
  const chunks: string[] = [];
  for (const arg of args) {
    const gitText = readVirtualGit(repo, arg);
    if (gitText !== undefined) {
      if (gitText === null) return fail(`cat: ${arg}: No such file or directory`, "That .git path does not exist yet.");
      chunks.push(gitText);
      continue;
    }
    const path = normalizePath(arg);
    if (path === null) return fail("cat: path escapes the repository");
    if (!(path in repo.files)) return fail(`cat: ${arg}: No such file or directory`);
    chunks.push(repo.files[path]);
  }
  return success(chunks.join(""));
}

function readVirtualGit(repo: Repo, arg: string): string | null | undefined {
  const path = arg.replace(/^\.\//, "");
  if (path !== ".git" && !path.startsWith(".git/")) return undefined;
  if (!repo.initialized) return null;
  if (path === ".git/HEAD") {
    return repo.head.type === "detached" ? `${repo.head.sha}\n` : `ref: refs/heads/${repo.head.name}\n`;
  }
  if (path === ".git/config") {
    let text = `[core]\n\trepositoryformatversion = 0\n[user]\n\tname = ${repo.config.name}\n\temail = ${repo.config.email}\n`;
    for (const [name, remote] of Object.entries(repo.remotes)) {
      text += `[remote "${name}"]\n\turl = ${remote.url}\n\tfetch = +refs/heads/*:refs/remotes/${name}/*\n`;
    }
    return text;
  }
  if (path.startsWith(".git/refs/")) {
    const sha = repo.refs[path.slice(".git/".length)];
    return sha ? `${sha}\n` : null;
  }
  return null;
}

function cmdHeadTail(repo: Repo, bin: "head" | "tail", args: string[]): Outcome {
  let n = 10;
  const files: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "-n") n = Number(args[++i] ?? "10");
    else if (/^-\d+$/.test(args[i])) n = Number(args[i].slice(1));
    else files.push(args[i]);
  }
  if (files.length === 0) return fail(`${bin}: missing file operand`);
  const path = normalizePath(files[0]);
  if (path === null || !(path in repo.files)) return fail(`${bin}: cannot open '${files[0]}'`);
  return success(sliceLines(repo.files[path], bin, n));
}

function sliceLines(text: string, bin: "head" | "tail", n: number) {
  const ended = text.endsWith("\n");
  const lines = text.split("\n");
  if (ended) lines.pop();
  const sliced = bin === "head" ? lines.slice(0, n) : lines.slice(-n);
  return `${sliced.join("\n")}${sliced.length ? "\n" : ""}`;
}

function cmdTouch(repo: Repo, args: string[]): Outcome {
  if (args.length === 0) return fail("touch: missing file operand");
  for (const arg of args) {
    const path = normalizePath(arg);
    if (path === null || path === "") return fail("touch: invalid path", "Paths must stay inside the repository.");
    if (isDotGit(path)) return fail("touch: refusing to edit .git");
    const parent = parentDir(path);
    if (parent && !directoryExists(repo, parent)) return fail(`touch: cannot touch '${arg}': No such file or directory`);
    if (!(path in repo.files)) repo.files[path] = "";
    rememberDirs(repo, path);
  }
  return success("", "Created the file in the working tree. Git will call it untracked until you git add it.");
}

function cmdMkdir(repo: Repo, args: string[]): Outcome {
  const parents = args.includes("-p");
  const dirs = args.filter((a) => a !== "-p");
  if (dirs.length === 0) return fail("mkdir: missing operand");
  for (const arg of dirs) {
    const path = normalizePath(arg);
    if (path === null || path === "") return fail("mkdir: invalid path");
    if (!parents) {
      const parent = parentDir(path);
      if (parent && !directoryExists(repo, parent)) return fail(`mkdir: cannot create directory '${arg}': No such file or directory`);
    }
    const parts = path.split("/");
    for (let i = 1; i <= parts.length; i++) {
      const dir = parts.slice(0, i).join("/");
      if (!parents && i < parts.length && !directoryExists(repo, dir)) {
        return fail(`mkdir: cannot create directory '${arg}': No such file or directory`);
      }
      if (!repo.dirs.includes(dir)) repo.dirs.push(dir);
    }
  }
  return success("", "Directory created. Git does not track empty directories — put a file inside it.");
}

function cmdRm(repo: Repo, args: string[]): Outcome {
  const recursive = args.some((a) => a === "-r" || a === "-rf" || a === "-fr");
  const paths = args.filter((a) => !a.startsWith("-"));
  if (paths.length === 0) return fail("rm: missing operand");
  for (const arg of paths) {
    const path = normalizePath(arg);
    if (path === null) return fail("rm: invalid path");
    if (isDotGit(path)) return fail("rm: refusing to remove .git");
    const childFiles = Object.keys(repo.files).filter((file) => file === path || file.startsWith(`${path}/`));
    const childDirs = repo.dirs.filter((dir) => dir === path || dir.startsWith(`${path}/`));
    if (childFiles.length === 0 && childDirs.length === 0) return fail(`rm: cannot remove '${arg}': No such file or directory`);
    if ((childDirs.length > 0 || childFiles.some((file) => file !== path)) && !recursive) {
      return fail(`rm: cannot remove '${arg}': Is a directory`);
    }
    for (const file of childFiles) delete repo.files[file];
    repo.dirs = repo.dirs.filter((dir) => dir !== path && !dir.startsWith(`${path}/`));
  }
  return success("", "Removed from the working tree only. If Git was tracking it, git status will show a deletion until you stage it.");
}

function cmdCopyMove(repo: Repo, bin: "cp" | "mv", args: string[]): Outcome {
  const paths = args.filter((a) => !a.startsWith("-"));
  if (paths.length < 2) return fail(`${bin}: missing file operand`);
  const from = normalizePath(paths[0]);
  let to = normalizePath(paths[1]);
  if (from === null || to === null) return fail(`${bin}: invalid path`);
  if (!(from in repo.files)) return fail(`${bin}: cannot stat '${paths[0]}': No such file or directory`);
  if (to && directoryExists(repo, to) && !(to in repo.files)) to = `${to}/${from.split("/").pop()}`;
  const parent = parentDir(to);
  if (parent && !directoryExists(repo, parent)) return fail(`${bin}: cannot create '${paths[1]}': No such file or directory`);
  repo.files[to] = repo.files[from];
  rememberDirs(repo, to);
  if (bin === "mv") {
    delete repo.files[from];
    if (from in repo.index) {
      repo.index[to] = repo.index[from];
      delete repo.index[from];
    }
  }
  return success(
    "",
    bin === "mv"
      ? "Moved the working tree file. If it was staged, the index entry moved with it."
      : "Copied the file in the working tree. The copy is untracked until you add it.",
  );
}

function cmdSed(repo: Repo, args: string[]): Outcome {
  let inplace = false;
  const rest = args.filter((a) => {
    if (a === "-i") {
      inplace = true;
      return false;
    }
    return true;
  });
  const expr = rest[0];
  const file = rest[1];
  const match = expr ? /^s\/([^/]*)\/([^/]*)\/([g]?)$/.exec(expr) : null;
  if (!match || !file) return fail("sed: GitQuest supports sed -i 's/old/new/g' file");
  const path = normalizePath(file);
  if (path === null || !(path in repo.files)) return fail(`sed: can't read ${file}`);
  const flags = match[3] === "g" ? "g" : "";
  const pattern = new RegExp(match[1].replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), flags);
  const next = repo.files[path].replace(pattern, match[2]);
  if (inplace) {
    repo.files[path] = next;
    return success("", "Edited the working tree file in place. The change is not staged.");
  }
  return success(next);
}

function cmdGit(repo: Repo, args: string[], depth = 0): Outcome {
  if (args.length === 0) return fail("usage: git <command>", "Try git status, git add, or git commit.");
  const [sub, ...rest] = args;
  switch (sub) {
    case "init":
      return gitInit(repo);
    case "status":
      return gitStatus(repo, rest);
    case "add":
      return gitAdd(repo, rest);
    case "commit":
      return gitCommit(repo, rest);
    case "log":
      return gitLog(repo, rest);
    case "show":
      return gitShow(repo, rest);
    case "diff":
      return gitDiff(repo, rest);
    case "branch":
      return gitBranch(repo, rest);
    case "switch":
      return gitSwitch(repo, rest);
    case "checkout":
      return gitCheckout(repo, rest);
    case "merge":
      return gitMerge(repo, rest);
    case "restore":
      return gitRestore(repo, rest);
    case "reset":
      return gitReset(repo, rest);
    case "revert":
      return gitRevert(repo, rest);
    case "rm":
      return gitRm(repo, rest);
    case "mv":
      return gitMv(repo, rest);
    case "stash":
      return gitStash(repo, rest);
    case "tag":
      return gitTag(repo, rest);
    case "remote":
      return gitRemote(repo, rest);
    case "push":
      return gitPush(repo, rest);
    case "fetch":
      return gitFetch(repo, rest);
    case "pull":
      return gitPull(repo, rest);
    case "clone":
      return gitClone(repo, rest);
    case "reflog":
      return gitReflog(repo);
    case "config":
      return gitConfig(repo, rest);
    case "rev-parse":
      return gitRevParse(repo, rest);
    case "blame":
      return gitBlame(repo, rest);
    case "merge-base":
      return gitMergeBase(repo, rest);
    case "rebase":
      return gitRebase(repo, rest);
    case "cherry-pick":
      return gitCherryPick(repo, rest);
    case "bisect":
      return gitBisect(repo, rest);
    case "worktree":
      return gitWorktree(repo, rest);
    case "submodule":
      return gitSubmodule(repo, rest);
    case "count-objects":
      return gitCountObjects(repo);
    case "rev-list":
      return gitRevList(repo, rest);
    case "verify-pack":
      return gitVerifyPack(repo);
    default: {
      const alias = repo.aliases[sub];
      if (alias && depth < 4) {
        return cmdGit(repo, [...alias.split(/\s+/).filter(Boolean), ...rest], depth + 1);
      }
      return fail(
        `git: '${sub}' is not available in this sandbox.`,
        "Supported: init, status, add, commit, log, show, diff, blame, branch, switch, checkout, merge, rebase, cherry-pick, bisect, restore, reset, revert, rm, mv, stash, tag, remote, fetch, pull, push, clone, reflog, config, worktree, submodule.",
      );
    }
  }
}

function gitInit(repo: Repo): Outcome {
  if (repo.initialized) {
    return success(
      `Reinitialized existing Git repository in /home/learner/repo/.git/`,
      "git init on an existing repository does not delete your commits.",
    );
  }
  repo.initialized = true;
  repo.head = { type: "branch", name: "main" };
  return success(
    "Initialized empty Git repository in /home/learner/repo/.git/\nhint: Using 'main' as the name for the initial branch.",
    "Git created .git and pointed HEAD at the unborn branch main. Nothing is committed yet.",
  );
}

function gitStatus(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  const changes = computeStatus(repo);
  if (args.includes("--porcelain") || args.includes("-s") || args.includes("--short")) {
    const lines = changes.map((c) => `${c.staged}${c.work} ${c.path}`);
    return success(lines.join("\n"));
  }
  const lines: string[] = [];
  if (repo.head.type === "detached") lines.push(`HEAD detached at ${repo.head.sha.slice(0, 7)}`);
  else lines.push(`On branch ${repo.head.name}`);
  if (repo.rebase?.started) lines.push(repo.rebase.conflict ? "interactive rebase in progress; Resolve conflicts and git rebase --continue." : "rebase in progress");
  if (repo.bisect && !repo.bisect.done) lines.push("You are currently bisecting.");
  const sha = headSha(repo);
  const branch = branchName(repo);
  if (branch && repo.upstream[branch] && sha) {
    const up = repo.upstream[branch];
    const remoteSha = repo.refs[`refs/remotes/${up.remote}/${up.branch}`];
    if (remoteSha) {
      const { ahead, behind } = aheadBehind(repo, sha, remoteSha);
      if (ahead === 0 && behind === 0) lines.push(`Your branch is up to date with '${up.remote}/${up.branch}'.`);
      else if (ahead && !behind) lines.push(`Your branch is ahead of '${up.remote}/${up.branch}' by ${ahead} commit${ahead === 1 ? "" : "s"}.`);
      else if (!ahead && behind) lines.push(`Your branch is behind '${up.remote}/${up.branch}' by ${behind} commit${behind === 1 ? "" : "s"}, and can be fast-forwarded.`);
      else lines.push(`Your branch and '${up.remote}/${up.branch}' have diverged.`);
    }
  }
  lines.push("");
  if (!sha) lines.push("No commits yet", "");
  if (repo.merging) {
    lines.push(`You have unmerged paths, or you are still merging branch '${repo.merging.branch}'.`, "");
  }
  const staged = changes.filter((c) => c.staged === "A" || c.staged === "M" || c.staged === "D");
  const unstaged = changes.filter((c) => c.work === "M" || c.work === "D");
  const untracked = changes.filter((c) => c.staged === "?");
  const unmerged = changes.filter((c) => c.staged === "U");
  if (unmerged.length) {
    lines.push("Unmerged paths:", '  (use "git add <file>..." to mark resolution)');
    for (const change of unmerged) lines.push(`\tboth modified:   ${change.path}`);
    lines.push("");
  }
  if (staged.length) {
    lines.push("Changes to be committed:", '  (use "git restore --staged <file>..." to unstage)');
    for (const change of staged) lines.push(`\t${stagedWord(change)}:   ${change.path}`);
    lines.push("");
  }
  if (unstaged.length) {
    lines.push("Changes not staged for commit:", '  (use "git add <file>..." to update what will be committed)', '  (use "git restore <file>..." to discard changes in working directory)');
    for (const change of unstaged) lines.push(`\t${change.work === "D" ? "deleted" : "modified"}:   ${change.path}`);
    lines.push("");
  }
  if (untracked.length) {
    lines.push("Untracked files:", '  (use "git add <file>..." to include in what will be committed)');
    for (const change of untracked) lines.push(`\t${change.path}`);
    lines.push("");
  }
  if (changes.length === 0) {
    lines.push(sha ? "nothing to commit, working tree clean" : 'nothing to commit (create/copy files and use "git add" to track)');
  } else if (!staged.length && !unmerged.length) {
    lines.push(untracked.length ? 'nothing added to commit but untracked files present (use "git add" to track)' : 'no changes added to commit (use "git add" and/or "git commit -a")');
  }
  return success(lines.join("\n"), "git status compares three places: the working tree, the index (staging), and HEAD.");
}

function stagedWord(change: Change) {
  if (change.staged === "A") return "new file";
  if (change.staged === "D") return "deleted";
  return "modified";
}

function gitAdd(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  const force = args.includes("-f") || args.includes("--force");
  const all = args.includes("-A") || args.includes("--all") || args.includes(".");
  const update = args.includes("-u") || args.includes("--update");
  const paths = args.filter((a) => !a.startsWith("-") && a !== ".");
  if (!all && !update && paths.length === 0) {
    return fail("Nothing specified, nothing added.", "Name a file, or use git add . to stage everything.");
  }
  if (all || update) stageAll(repo, { force, updateOnly: update && !all });
  for (const path of paths) {
    const error = stageOne(repo, path, force);
    if (error) return fail(error, "Check the path with ls or git status.");
  }
  return success("", "Those changes are in the staging area (the index). They are not history until you commit.");
}

function stageAll(repo: Repo, opts: { force: boolean; updateOnly: boolean }) {
  const head = flattenCommit(repo, headSha(repo));
  for (const path of Object.keys(repo.files)) {
    if (!opts.force && ignored(repo, path) && !(path in repo.index) && !(path in head)) continue;
    if (opts.updateOnly && !(path in head) && !(path in repo.index)) continue;
    stageOne(repo, path, opts.force);
  }
  for (const path of new Set([...Object.keys(repo.index), ...Object.keys(head)])) {
    if (!(path in repo.files)) delete repo.index[path];
  }
  repo.conflicts = repo.conflicts.filter((path) => hasMarkers(repo.files[path] ?? ""));
}

function stageOne(repo: Repo, input: string, force: boolean): string | null {
  const path = normalizePath(input);
  if (path === null) return `fatal: path '${input}' escapes the repository`;
  if (directoryExists(repo, path) && !(path in repo.files)) {
    const children = Object.keys(repo.files).filter((file) => file.startsWith(`${path}/`));
    if (children.length === 0) return `fatal: pathspec '${input}' did not match any files`;
    for (const child of children) {
      const error = stageOne(repo, child, force);
      if (error) return error;
    }
    return null;
  }
  const head = flattenCommit(repo, headSha(repo));
  const inWork = path in repo.files;
  const inIndex = path in repo.index;
  const inHead = path in head;
  if (!inWork && !inIndex && !inHead) return `fatal: pathspec '${input}' did not match any files`;
  if (!inWork) {
    delete repo.index[path];
    repo.conflicts = repo.conflicts.filter((item) => item !== path);
    return null;
  }
  if (!force && ignored(repo, path) && !inIndex && !inHead) {
    return `The following paths are ignored by .gitignore:\n${path}\nUse -f if you really want to add them.`;
  }
  if (repo.conflicts.includes(path) && hasMarkers(repo.files[path])) {
    return `error: ${path} still contains conflict markers (<<<<<<<). Edit the file, then git add it.`;
  }
  repo.index[path] = storeBlob(repo, repo.files[path]);
  repo.conflicts = repo.conflicts.filter((item) => item !== path);
  return null;
}

function gitCommit(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  let all = false;
  let amend = false;
  let allowEmpty = false;
  const messages: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "-a" || arg === "--all") all = true;
    else if (arg === "--amend") amend = true;
    else if (arg === "--allow-empty") allowEmpty = true;
    else if (arg === "-am") {
      all = true;
      messages.push(args[++i] ?? "");
    } else if (arg === "-m" || arg === "--message") messages.push(args[++i] ?? "");
    else if (arg.startsWith("-m") && arg.length > 2) messages.push(arg.slice(2));
    else return fail(`git commit: unknown option ${arg}`, "Use git commit -m \"your message\".");
  }
  if (all) stageTrackedUpdates(repo);
  const parent = headSha(repo);
  const amending = parent ? repo.objects[parent] : null;
  if (amend) {
    if (!amending || amending.type !== "commit") return fail("fatal: --amend is not possible until the first commit exists.");
    if (repo.merging) return fail("fatal: cannot --amend while a merge is in progress. Commit or abort the merge first.");
  }
  if (repo.conflicts.length) {
    return fail(
      `error: Committing is not possible because you have unmerged files:\n${repo.conflicts.map((p) => `\t${p}`).join("\n")}`,
      "Open the conflicted file, remove the conflict markers, then git add it.",
    );
  }
  const message = messages.length
    ? messages.join("\n\n")
    : amend && amending && amending.type === "commit"
      ? amending.message
      : repo.merging
        ? `Merge branch '${repo.merging.branch}'`
        : null;
  if (!message || !message.trim()) {
    return fail(
      "Aborting commit due to empty commit message.",
      "Git needs a message. Example: git commit -m \"Describe why this snapshot exists\"",
    );
  }
  const tree = writeTree(repo, repo.index);
  const headTree = parent && repo.objects[parent]?.type === "commit" ? repo.objects[parent].tree : null;
  const previousMessage = amending && amending.type === "commit" ? amending.message : null;
  if (tree === headTree && !repo.merging && !(amend && message !== previousMessage) && !allowEmpty) {
    return fail(
      "nothing to commit, working tree clean",
      parent ? "The index matches HEAD. Stage a change with git add before committing." : "Stage a file with git add before the first commit.",
    );
  }
  let parents = parent ? [parent] : [];
  if (amend && amending && amending.type === "commit") parents = [...amending.parents];
  else if (repo.merging) parents.push(repo.merging.sha);
  if (hookRejects(repo)) {
    return fail(
      "error: pre-commit hook failed\nfound TODO-FAIL in the staged snapshot",
      "The pre-commit hook refused this commit. Take TODO-FAIL out of the staged files, then commit again.",
    );
  }
  const sha = storeCommit(repo, tree, parents, message.trim());
  const branch = branchName(repo);
  moveBranchTo(repo, sha);
  logRef(repo, sha, amend ? `commit (amend): ${firstLine(message)}` : `commit: ${firstLine(message)}`);
  repo.merging = null;
  repo.mergeBackup = null;
  const label = branch ?? "HEAD";
  return success(
    `[${label} ${sha.slice(0, 7)}] ${firstLine(message)}\n 1 snapshot committed`,
    parents.length > 1
      ? "This is a merge commit: it has two parents, so both lines of history stay reachable."
      : amend
        ? "Amend replaced the latest commit with a new snapshot. The previous commit is no longer on the branch, but the reflog still remembers it."
        : "Git stored a snapshot and moved the branch pointer (and HEAD) to it. The staging area now matches that commit.",
  );
}

function stageTrackedUpdates(repo: Repo) {
  const head = flattenCommit(repo, headSha(repo));
  for (const path of Object.keys(head)) {
    if (!(path in repo.files)) delete repo.index[path];
    else if (repo.files[path] !== blob(repo, repo.index[path] ?? "")) repo.index[path] = storeBlob(repo, repo.files[path]);
  }
}

function storeCommit(repo: Repo, tree: string, parents: string[], message: string) {
  const time = repo.clock;
  repo.clock += 60;
  const author = `${repo.config.name} <${repo.config.email}>`;
  const stamp = `${author} ${time} +0000`;
  const stored = message.endsWith("\n") ? message.slice(0, -1) : message;
  const content = `tree ${tree}\n${parents.map((p) => `parent ${p}\n`).join("")}author ${stamp}\ncommitter ${stamp}\n\n${stored}\n`;
  const hash = sha1(`commit ${content.length}\0${content}`);
  repo.objects[hash] = { type: "commit", tree, parents, author, message: stored, time };
  return hash;
}

function gitLog(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  const all = args.includes("--all");
  const oneline = args.includes("--oneline");
  let limit = Infinity;
  const nFlag = args.indexOf("-n");
  if (nFlag >= 0) limit = Number(args[nFlag + 1] ?? "0");
  const dashed = args.find((a) => /^-\d+$/.test(a));
  if (dashed) limit = Number(dashed.slice(1));
  const shas = new Set<string>();
  const seeds: string[] = [];
  if (all) {
    for (const [ref, sha] of Object.entries(repo.refs)) {
      if (ref.startsWith("refs/heads/") || ref.startsWith("refs/remotes/") || ref.startsWith("refs/tags/")) seeds.push(peel(repo, sha));
    }
  }
  const head = headSha(repo);
  if (head) seeds.push(head);
  if (seeds.length === 0) return fail("fatal: your current branch does not have any commits yet", "Make a commit, then git log can show it.");
  for (const seed of seeds) for (const sha of reachable(repo, seed)) shas.add(sha);
  const commits = [...shas]
    .map((sha) => repo.objects[sha])
    .filter((obj): obj is Extract<Obj, { type: "commit" }> => obj?.type === "commit")
    .map((obj) => ({ sha: objectSha(repo, obj), obj }))
    .sort((a, b) => b.obj.time - a.obj.time || (a.sha < b.sha ? 1 : -1))
    .slice(0, limit);
  let selected = commits;
  const grepAt = args.indexOf("--grep");
  if (grepAt >= 0) {
    const needle = (args[grepAt + 1] ?? "").toLowerCase();
    selected = selected.filter(({ obj }) => obj.message.toLowerCase().includes(needle));
  }
  const rangeArg = args.find((arg) => !arg.startsWith("-") && arg.includes(".."));
  if (rangeArg) {
    const triple = rangeArg.includes("...");
    const [leftRaw, rightRaw] = rangeArg.split(/\.{2,3}/);
    const left = resolveRev(repo, leftRaw || "HEAD");
    const right = resolveRev(repo, rightRaw || "HEAD");
    if (!left || !right) return fail(`fatal: ambiguous argument '${rangeArg}'`, "Use branch names or commit ids on both sides of ..");
    const fromLeft = reachable(repo, left);
    const fromRight = reachable(repo, right);
    const allow = new Set<string>();
    if (triple) {
      for (const sha of fromLeft) if (!fromRight.has(sha)) allow.add(sha);
      for (const sha of fromRight) if (!fromLeft.has(sha)) allow.add(sha);
    } else {
      for (const sha of fromRight) if (!fromLeft.has(sha)) allow.add(sha);
    }
    selected = selected.filter(({ sha }) => allow.has(sha));
  }
  const pickaxe = args.indexOf("-S");
  if (pickaxe >= 0) {
    const needle = args[pickaxe + 1] ?? "";
    selected = selected.filter(({ sha, obj }) => textChanged(repo, obj.parents[0] ?? null, sha, needle, false));
  }
  const pickaxeRegex = args.indexOf("-G");
  if (pickaxeRegex >= 0) {
    const needle = args[pickaxeRegex + 1] ?? "";
    selected = selected.filter(({ sha, obj }) => textChanged(repo, obj.parents[0] ?? null, sha, needle, true));
  }
  const labels = labelsBySha(repo);
  const graph = args.includes("--graph");
  if (oneline) {
    return success(
      selected
        .map(({ sha, obj }) => {
          const deco = labels.get(sha);
          const mark = graph ? "* " : "";
          return `${mark}${sha.slice(0, 7)}${deco?.length ? ` (${deco.join(", ")})` : ""} ${firstLine(obj.message)}`;
        })
        .join("\n"),
      graph
        ? "Each star is a commit. This sandbox draws a simple graph: parents stay in the list, and merge commits are still in history."
        : "Each line is one commit: a short id, the refs pointing at it, and the message. HEAD is where you are now.",
    );
  }
  const blocks = selected.map(({ sha, obj }) => {
    const deco = labels.get(sha);
    return `commit ${sha}${deco?.length ? ` (${deco.join(", ")})` : ""}\nAuthor: ${obj.author}\nDate:   ${formatTime(obj.time)}\n\n    ${obj.message.split("\n").join("\n    ")}\n`;
  });
  return success(blocks.join("\n"), "git log walks backward from HEAD through parent commits. It does not change the repository.");
}

function objectSha(repo: Repo, target: Obj) {
  const found = Object.entries(repo.objects).find(([, obj]) => obj === target);
  return found?.[0] ?? "";
}

function formatTime(time: number) {
  return new Date(time * 1000).toUTCString().replace("GMT", "+0000");
}

function gitShow(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  const spec = args.find((a) => !a.startsWith("-")) ?? "HEAD";
  if (spec.includes(":")) {
    const idx = spec.indexOf(":");
    const rev = spec.slice(0, idx) || "HEAD";
    const path = spec.slice(idx + 1);
    const at = resolveRev(repo, rev);
    if (!at) return fail(`fatal: invalid object name '${rev}'.`);
    const files = flattenCommit(repo, at);
    if (!(path in files)) return fail(`fatal: path '${path}' does not exist in '${rev}'`);
    return success(files[path], "This is the blob stored in that commit. The working tree was not changed.");
  }
  const sha = resolveRev(repo, spec);
  if (!sha) return fail(`fatal: ambiguous argument '${spec}'`, "Use a branch name, tag, or the start of a commit id.");
  const obj = repo.objects[sha];
  if (!obj || obj.type !== "commit") return fail("fatal: not a commit");
  const parent = obj.parents[0] ?? null;
  const diff = unified(repo, flattenCommit(repo, parent), flattenCommit(repo, sha), parent ? "a/" : "/dev/null", "b/");
  return success(`commit ${sha}\nAuthor: ${obj.author}\nDate:   ${formatTime(obj.time)}\n\n    ${obj.message}\n\n${diff}`.trimEnd(), "git show is the commit message plus the patch against its parent.");
}

function gitDiff(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  const staged = args.some((a) => a === "--staged" || a === "--cached");
  const positional = args.filter((arg) => !arg.startsWith("-"));
  if (!staged && positional.length >= 1 && resolveRev(repo, positional[0])) {
    const left = resolveRev(repo, positional[0]);
    const right = positional[1] ? resolveRev(repo, positional[1]) : null;
    if (positional[1] && !right) return fail(`fatal: bad revision '${positional[1]}'`);
    if (!left) return fail(`fatal: bad revision '${positional[0]}'`);
    if (right) {
      return success(
        unified(repo, flattenCommit(repo, left), flattenCommit(repo, right), "a/", "b/"),
        "This compares two commits. It does not change either branch.",
      );
    }
    return success(
      unified(repo, flattenCommit(repo, left), repo.files, "a/", "b/", true),
      "This compares the working tree with that commit.",
    );
  }
  const head = flattenCommit(repo, headSha(repo));
  const indexFiles: Record<string, string> = {};
  for (const [path, hash] of Object.entries(repo.index)) indexFiles[path] = blob(repo, hash);
  const text = staged ? unified(repo, head, indexFiles, "a/", "b/") : unified(repo, indexFiles, repo.files, "a/", "b/", true);
  return success(
    text,
    staged
      ? "This is what your next commit will record: index versus HEAD."
      : "This is what you have edited but not staged: working tree versus the index.",
  );
}

function unified(
  _repo: Repo,
  before: Record<string, string>,
  after: Record<string, string>,
  aPrefix: string,
  bPrefix: string,
  skipUntracked = false,
) {
  const paths = new Set([...Object.keys(before), ...Object.keys(after)]);
  const chunks: string[] = [];
  for (const path of [...paths].sort()) {
    if (skipUntracked && !(path in before)) continue;
    const a = before[path];
    const b = after[path];
    if (a === b) continue;
    chunks.push(`diff --git ${aPrefix}${path} ${bPrefix}${path}`);
    if (a === undefined) chunks.push("new file mode 100644", "--- /dev/null", `+++ ${bPrefix}${path}`);
    else if (b === undefined) chunks.push(`--- ${aPrefix}${path}`, "+++ /dev/null");
    else chunks.push(`--- ${aPrefix}${path}`, `+++ ${bPrefix}${path}`);
    chunks.push(formatPatch(a ?? "", b ?? ""));
  }
  return chunks.join("\n");
}

function formatPatch(a: string, b: string) {
  const aLines = a === "" ? [] : a.split("\n");
  const bLines = b === "" ? [] : b.split("\n");
  if (a.endsWith("\n")) aLines.pop();
  if (b.endsWith("\n")) bLines.pop();
  if (aLines.length * bLines.length > 20000) return `@@ file differs (${aLines.length} → ${bLines.length} lines) @@`;
  const dp = Array.from({ length: aLines.length + 1 }, () => new Uint16Array(bLines.length + 1));
  for (let i = aLines.length - 1; i >= 0; i--) {
    for (let j = bLines.length - 1; j >= 0; j--) {
      dp[i][j] = aLines[i] === bLines[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out: string[] = [];
  let i = 0;
  let j = 0;
  while (i < aLines.length && j < bLines.length) {
    if (aLines[i] === bLines[j]) {
      out.push(` ${aLines[i]}`);
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) out.push(`-${aLines[i++]}`);
    else out.push(`+${bLines[j++]}`);
  }
  while (i < aLines.length) out.push(`-${aLines[i++]}`);
  while (j < bLines.length) out.push(`+${bLines[j++]}`);
  return [`@@ -${aLines.length || 0} +${bLines.length || 0} @@`, ...out].join("\n");
}

function gitBranch(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  const sha = headSha(repo);
  const deleteIdx = args.findIndex((a) => a === "-d" || a === "-D");
  const rename = args.includes("-m") || args.includes("-M");
  if (deleteIdx >= 0) {
    const name = args[deleteIdx + 1];
    if (!name || !repo.refs[`refs/heads/${name}`]) return fail(`error: branch '${name ?? ""}' not found`);
    if (branchName(repo) === name) return fail(`error: Cannot delete branch '${name}' checked out at '/home/learner/repo'`);
    const target = repo.refs[`refs/heads/${name}`];
    const merged = sha ? reachable(repo, sha).has(target) : false;
    if (!merged && args[deleteIdx] !== "-D") {
      return fail(
        `error: The branch '${name}' is not fully merged.\nIf you are sure you want to delete it, run git branch -D ${name}`,
        "Git is protecting commits that are only reachable from this branch.",
      );
    }
    delete repo.refs[`refs/heads/${name}`];
    delete repo.upstream[name];
    repo.lost[name] = [target, ...(repo.lost[name] ?? [])];
    return success(`Deleted branch ${name} (was ${target.slice(0, 7)}).`, "The branch label is gone. The tip is still in the reflog as " + name + "@{0} until something else reuses that name.");
  }
  if (rename) {
    const names = args.filter((a) => !a.startsWith("-"));
    const from = names.length === 2 ? names[0] : branchName(repo);
    const to = names.length === 2 ? names[1] : names[0];
    if (!from || !to) return fail("usage: git branch -m <newname>");
    if (!validRefName(to)) return fail(`fatal: '${to}' is not a valid branch name`);
    if (repo.refs[`refs/heads/${to}`]) return fail(`fatal: a branch named '${to}' already exists`);
    if (repo.refs[`refs/heads/${from}`]) {
      repo.refs[`refs/heads/${to}`] = repo.refs[`refs/heads/${from}`];
      delete repo.refs[`refs/heads/${from}`];
    }
    if (repo.head.type === "branch" && repo.head.name === from) repo.head = { type: "branch", name: to };
    if (repo.upstream[from]) {
      repo.upstream[to] = repo.upstream[from];
      delete repo.upstream[from];
    }
    return success("", `Renamed the branch. HEAD now says ${to}. A rename does not copy commits — the pointer just has a new label.`);
  }
  const verbose = args.includes("-v") || args.includes("-vv");
  const showAll = args.includes("-a") || args.includes("--all");
  const names = args.filter((a) => !a.startsWith("-"));
  if (names.length === 0) {
    if (!sha) return fail("fatal: not a valid object name: 'main'", "Create the first commit. Until then there is no commit for a branch to point at.");
    const lines: string[] = [];
    for (const [ref, target] of Object.entries(repo.refs).sort()) {
      if (ref.startsWith("refs/heads/")) {
        const name = ref.slice("refs/heads/".length);
        const current = branchName(repo) === name;
        const obj = repo.objects[target];
        const msg = obj?.type === "commit" ? firstLine(obj.message) : "";
        const up = repo.upstream[name];
        const track = verbose && up ? ` [${up.remote}/${up.branch}]` : "";
        lines.push(`${current ? "* " : "  "}${name}${verbose ? ` ${target.slice(0, 7)}${track} ${msg}` : ""}`);
      } else if (showAll && ref.startsWith("refs/remotes/")) {
        lines.push(`  ${ref.slice("refs/remotes/".length)}`);
      }
    }
    return success(lines.join("\n"), "A branch is a movable label on a commit. The star is the branch HEAD is using.");
  }
  const name = names[0];
  const start = names[1] ? resolveRev(repo, names[1]) : sha;
  if (!sha && !names[1]) return fail("fatal: not a valid object name: 'HEAD'", "You need at least one commit before creating another branch.");
  if (names[1] && !start) return fail(`fatal: not a valid object name: '${names[1]}'`, "Pass a branch, tag, HEAD~n, or the start of a commit id.");
  if (!start) return fail("fatal: not a valid object name: 'HEAD'", "You need at least one commit before creating another branch.");
  if (!validRefName(name)) return fail(`fatal: '${name}' is not a valid branch name`);
  if (repo.refs[`refs/heads/${name}`]) return fail(`fatal: a branch named '${name}' already exists`);
  repo.refs[`refs/heads/${name}`] = start;
  return success("", `Created branch ${name} pointing at ${start.slice(0, 7)}. HEAD did not move — you are still on ${branchName(repo) ?? "a detached commit"}.`);
}

function gitSwitch(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  const create = args.includes("-c") || args.includes("-C");
  const detach = args.includes("--detach");
  const names = args.filter((a) => !a.startsWith("-"));
  if (create) {
    const name = names[0];
    const start = names[1] ? resolveRev(repo, names[1]) : headSha(repo);
    if (!name) return fail("usage: git switch -c <name>");
    if (!validRefName(name)) return fail(`fatal: '${name}' is not a valid branch name`);
    if (repo.refs[`refs/heads/${name}`] && !args.includes("-C")) return fail(`fatal: a branch named '${name}' already exists`);
    if (!start && names[1]) return fail(`fatal: invalid reference: ${names[1]}`);
    const blocked = switchBlocked(repo, start);
    if (blocked) return blocked;
    if (start) repo.refs[`refs/heads/${name}`] = start;
    const from = branchName(repo) ?? "HEAD";
    if (start) checkoutTree(repo, start);
    repo.head = { type: "branch", name };
    if (start) logRef(repo, start, `checkout: moving from ${from} to ${name}`);
    return success(
      `Switched to ${start ? "a new" : "a new unborn"} branch '${name}'`,
      start
        ? `Branch ${name} was created and HEAD now points at it. New commits will move ${name}, not ${from}.`
        : `HEAD now names ${name}. The first commit will create it.`,
    );
  }
  if (names.length === 0) return fail("usage: git switch <branch>");
  if (detach) return detachAt(repo, names[0]);
  return switchTo(repo, names[0]);
}

function switchTo(repo: Repo, name: string): Outcome {
  const sha = repo.refs[`refs/heads/${name}`];
  if (!sha) return fail(`fatal: invalid reference: ${name}`, `No local branch is named ${name}. Create one with git switch -c ${name}.`);
  if (branchName(repo) === name) return success(`Already on '${name}'`, "HEAD was already on this branch, so nothing moved.");
  const blocked = switchBlocked(repo, sha);
  if (blocked) return blocked;
  const from = branchName(repo) ?? shortSha(headSha(repo) ?? sha);
  checkoutTree(repo, sha);
  repo.head = { type: "branch", name };
  logRef(repo, sha, `checkout: moving from ${from} to ${name}`);
  return success(`Switched to branch '${name}'`, `HEAD now points at ${name} (${sha.slice(0, 7)}). Your working tree matches that commit, except for any local edits Git was able to carry along.`);
}

function detachAt(repo: Repo, rev: string): Outcome {
  const sha = resolveRev(repo, rev);
  if (!sha) return fail(`fatal: invalid reference: ${rev}`);
  const blocked = switchBlocked(repo, sha);
  if (blocked) return blocked;
  checkoutTree(repo, sha);
  repo.head = { type: "detached", sha };
  logRef(repo, sha, `checkout: moving to ${rev}`);
  return success(
    `HEAD is now at ${sha.slice(0, 7)} ${firstLine((repo.objects[sha] as Extract<Obj, { type: "commit" }>).message)}`,
    "Detached HEAD means you are on a commit, not a branch name. Commits you make can be lost unless you create a branch.",
  );
}

function gitCheckout(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  if (args.includes("-b") || args.includes("-B")) {
    const flag = args.includes("-B") ? "-C" : "-c";
    const rest = args.filter((a) => a !== "-b" && a !== "-B");
    return gitSwitch(repo, [flag, ...rest]);
  }
  if (args[0] === "--") return gitRestore(repo, args.slice(1));
  if (args.length === 1 && repo.refs[`refs/heads/${args[0]}`]) return switchTo(repo, args[0]);
  if (args.length === 1 && resolveRev(repo, args[0]) && !(normalizePath(args[0]) && args[0] in repo.files)) {
    return detachAt(repo, args[0]);
  }
  return gitRestore(repo, args);
}

function gitMerge(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  if (args.includes("--abort")) {
    if (!repo.merging || !repo.mergeBackup) return fail("fatal: There is no merge to abort.");
    repo.files = repo.mergeBackup.files;
    repo.index = repo.mergeBackup.index;
    repo.dirs = repo.mergeBackup.dirs;
    repo.conflicts = [];
    repo.merging = null;
    repo.mergeBackup = null;
    return success("", "The merge stopped and your files are back to how they were before git merge.");
  }
  const names = args.filter((a) => !a.startsWith("-") && a !== "-m");
  const msgIdx = args.indexOf("-m");
  const customMessage = msgIdx >= 0 ? args[msgIdx + 1] : null;
  const name = names[0];
  if (!name) return fail("usage: git merge <branch>");
  if (repo.merging) return fail("error: Merging is already in progress. Commit or abort it.");
  const sha = headSha(repo);
  if (!sha) return fail("fatal: your current branch does not have any commits yet");
  const dirty = computeStatus(repo).some((change) => change.staged !== "?" && (change.staged !== " " || (change.work !== " " && change.work !== "?")));
  if (dirty) {
    return fail(
      "error: Your local changes would be overwritten by merge.\nPlease commit your changes or stash them before you merge.",
      "Commit or stash uncommitted work first. Merge needs a clean snapshot to compare.",
    );
  }
  const theirs = resolveRev(repo, name);
  if (!theirs) return fail(`merge: ${name} - not something we can merge`, `Cannot find a branch or commit named ${name}.`);
  if (theirs === sha) return success("Already up to date.", "That ref points at the same commit as HEAD.");
  const base = mergeBase(repo, sha, theirs);
  if (base === theirs) return success("Already up to date.", `${name} is already contained in your current commit.`);
  if (base === sha && !args.includes("--no-ff")) {
    moveBranchTo(repo, theirs);
    replaceWithCommit(repo, theirs);
    logRef(repo, theirs, `merge ${name}: Fast-forward`);
    return success(
      `Updating ${sha.slice(0, 7)}..${theirs.slice(0, 7)}\nFast-forward`,
      "Fast-forward: your branch had no unique commits, so Git only slid the branch pointer forward. No merge commit was created.",
    );
  }
  if (base === sha && args.includes("--no-ff")) {
    const theirFiles = flattenCommit(repo, theirs);
    repo.files = { ...theirFiles };
    repo.index = {};
    for (const [path, content] of Object.entries(theirFiles)) repo.index[path] = storeBlob(repo, content);
    repo.dirs = dirsFromFiles(repo.files);
    const tree = writeTree(repo, repo.index);
    const message = customMessage ?? `Merge branch '${name}'`;
    const mergeSha = storeCommit(repo, tree, [sha, theirs], message);
    moveBranchTo(repo, mergeSha);
    logRef(repo, mergeSha, `merge ${name}: Merge made by the 'ort' strategy.`);
    return success(
      `Merge made by the 'ort' strategy.\n ${mergeSha.slice(0, 7)} ${firstLine(message)}`,
      "--no-ff kept the branch in history by writing a merge commit even though a fast-forward was possible.",
    );
  }
  const baseFiles = flattenCommit(repo, base);
  const ours = flattenCommit(repo, sha);
  const theirFiles = flattenCommit(repo, theirs);
  const paths = new Set([...Object.keys(baseFiles), ...Object.keys(ours), ...Object.keys(theirFiles)]);
  const next: Record<string, string> = {};
  const conflicts: string[] = [];
  for (const path of paths) {
    const b = path in baseFiles ? baseFiles[path] : null;
    const o = path in ours ? ours[path] : null;
    const t = path in theirFiles ? theirFiles[path] : null;
    if (o === t) {
      if (o !== null) next[path] = o;
      continue;
    }
    if (o === b) {
      if (t !== null) next[path] = t;
      continue;
    }
    if (t === b) {
      if (o !== null) next[path] = o;
      continue;
    }
    conflicts.push(path);
    const oText = o ?? "";
    const tText = t ?? "";
    next[path] = `<<<<<<< HEAD\n${oText}${oText.endsWith("\n") || oText === "" ? "" : "\n"}=======\n${tText}${tText.endsWith("\n") || tText === "" ? "" : "\n"}>>>>>>> ${name}\n`;
  }
  repo.mergeBackup = { files: { ...repo.files }, index: { ...repo.index }, dirs: [...repo.dirs] };
  if (conflicts.length === 0) {
    repo.files = next;
    repo.index = {};
    for (const [path, content] of Object.entries(next)) repo.index[path] = storeBlob(repo, content);
    repo.dirs = dirsFromFiles(repo.files);
    const tree = writeTree(repo, repo.index);
    const message = customMessage ?? `Merge branch '${name}'`;
    const mergeSha = storeCommit(repo, tree, [sha, theirs], message);
    moveBranchTo(repo, mergeSha);
    logRef(repo, mergeSha, `merge ${name}: Merge made by the 'ort' strategy.`);
    return success(
      `Merge made by the 'ort' strategy.\n ${mergeSha.slice(0, 7)} ${firstLine(message)}`,
      "Both branches had unique commits. Git combined them into a merge commit with two parents.",
    );
  }
  repo.files = next;
  repo.index = {};
  for (const [path, content] of Object.entries(next)) {
    if (!conflicts.includes(path)) repo.index[path] = storeBlob(repo, content);
  }
  repo.dirs = dirsFromFiles(repo.files);
  repo.conflicts = conflicts;
  repo.merging = { branch: name, sha: theirs };
  return fail(
    `Auto-merging ${conflicts.join(", ")}\nCONFLICT (content): Merge conflict in ${conflicts.join(", ")}\nAutomatic merge failed; fix conflicts and then commit the result.`,
    "The same lines changed on both branches. Edit the file to keep what you want, delete the <<<<<<< markers, git add the file, then git commit.",
    true,
  );
}

function gitRestore(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  let staged = false;
  let source = "HEAD";
  const paths: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--staged" || arg === "--cached") staged = true;
    else if (arg === "--worktree") staged = false;
    else if (arg === "--source") source = args[++i] ?? "HEAD";
    else if (arg.startsWith("--source=")) source = arg.slice("--source=".length);
    else if (arg !== "--") paths.push(arg);
  }
  if (paths.length === 0) return fail("fatal: you must specify path(s) to restore");
  const sha = source === "HEAD" || source === "index" ? headSha(repo) : resolveRev(repo, source);
  if (source !== "index" && !sha && staged) return fail("fatal: could not resolve HEAD");
  const fromHead = flattenCommit(repo, sha);
  for (const input of paths) {
    const expanded = input === "." ? Object.keys({ ...repo.files, ...repo.index, ...fromHead }) : [input];
    for (const item of expanded) {
      const path = normalizePath(item);
      if (path === null) return fail("fatal: invalid path");
      if (staged) {
        if (path in fromHead) repo.index[path] = storeBlob(repo, fromHead[path]);
        else delete repo.index[path];
      } else if (source === "index" || !args.some((a) => a.startsWith("--source"))) {
        if (staged) continue;
        if (path in repo.index) repo.files[path] = blob(repo, repo.index[path]);
        else if (path in fromHead) repo.files[path] = fromHead[path];
        else delete repo.files[path];
      } else if (path in fromHead) {
        repo.files[path] = fromHead[path];
        repo.index[path] = storeBlob(repo, fromHead[path]);
      } else {
        delete repo.files[path];
        delete repo.index[path];
      }
    }
  }
  return success(
    "",
    staged
      ? "Unstaged. The index copy of those files matches HEAD again; the working tree was left as-is."
      : "Discarded working tree edits for those paths so they match the staged (or HEAD) copy.",
  );
}

function gitReset(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  let mode: "soft" | "mixed" | "hard" = "mixed";
  const rest: string[] = [];
  for (const arg of args) {
    if (arg === "--soft") mode = "soft";
    else if (arg === "--mixed") mode = "mixed";
    else if (arg === "--hard") mode = "hard";
    else rest.push(arg);
  }
  let rev = "HEAD";
  let paths: string[] = [];
  if (rest.length && (resolveRev(repo, rest[0]) || rest[0] === "HEAD")) {
    rev = rest[0];
    paths = rest.slice(1);
  } else paths = rest;
  const sha = resolveRev(repo, rev);
  if (!sha) return fail(`fatal: ambiguous argument '${rev}': unknown revision`);
  if (paths.length) {
    if (mode === "hard") return fail("fatal: Cannot do hard reset with paths.");
    const files = flattenCommit(repo, sha);
    for (const input of paths) {
      const path = normalizePath(input);
      if (!path) return fail("fatal: invalid path");
      if (path in files) repo.index[path] = storeBlob(repo, files[path]);
      else delete repo.index[path];
    }
    return success("", "Moved those paths in the index back to the chosen commit. The working tree files stayed put.");
  }
  repo.origHead = headSha(repo);
  moveBranchTo(repo, sha);
  logRef(repo, sha, `reset: moving to ${rev}`);
  if (mode === "hard") {
    replaceWithCommit(repo, sha);
    repo.merging = null;
    repo.mergeBackup = null;
    repo.conflicts = [];
    const obj: Obj | undefined = repo.objects[sha];
    const msg = obj?.type === "commit" ? firstLine(obj.message) : "";
    return success(`HEAD is now at ${sha.slice(0, 7)} ${msg}`, "Hard reset moved the branch, the index, and the working tree. Uncommitted work on this branch was discarded.");
  }
  if (mode === "mixed") {
    const files = flattenCommit(repo, sha);
    repo.index = {};
    for (const [path, content] of Object.entries(files)) repo.index[path] = storeBlob(repo, content);
    repo.conflicts = [];
    repo.merging = null;
    repo.mergeBackup = null;
    return success("", "Mixed reset (the default) moved the branch and reset the index, but left your working tree files in place. Previously committed edits now look unstaged.");
  }
  return success("", "Soft reset moved only the branch pointer. Your index and working tree still hold the newer changes, so they look staged.");
}

function gitRevert(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  const mainlineAt = args.indexOf("-m");
  const mainline = mainlineAt >= 0 ? Number(args[mainlineAt + 1]) : null;
  const rev = args.find((arg, index) => !arg.startsWith("-") && (mainlineAt < 0 || index !== mainlineAt + 1));
  if (!rev) return fail("usage: git revert <commit>");
  const sha = resolveRev(repo, rev);
  if (!sha) return fail(`fatal: bad revision '${rev}'`);
  const obj = repo.objects[sha];
  if (!obj || obj.type !== "commit") return fail("fatal: not a commit");
  if (computeStatus(repo).some((c) => c.staged !== "?" && c.staged !== " " || (c.work !== " " && c.work !== "?"))) {
    return fail("error: your local changes would be overwritten by revert.\nPlease commit or stash them.");
  }
  if (obj.parents.length > 1) {
    if (!mainline || mainline < 1 || mainline > obj.parents.length) {
      return fail(
        "error: commit is a merge but no -m option was given.",
        "A merge has more than one parent. git revert -m 1 keeps the first parent (usually the branch you merged into) and undoes the other side.",
      );
    }
  } else if (obj.parents.length !== 1) {
    return fail("fatal: GitQuest can revert commits that have exactly one parent, or a merge with -m.");
  }
  const parentIndex = obj.parents.length > 1 ? mainline! - 1 : 0;
  const parentFiles = flattenCommit(repo, obj.parents[parentIndex]);
  const thisFiles = flattenCommit(repo, sha);
  const current = flattenCommit(repo, headSha(repo));
  const next = { ...current };
  const paths = new Set([...Object.keys(parentFiles), ...Object.keys(thisFiles)]);
  for (const path of paths) {
    const before = path in parentFiles ? parentFiles[path] : null;
    const after = path in thisFiles ? thisFiles[path] : null;
    if (before === after) continue;
    const now = path in current ? current[path] : null;
    if (now !== after) {
      return fail(`error: could not revert ${path} — it has changed since that commit.`, "Revert applies the inverse patch. Commit or stash later edits first.");
    }
    if (before === null) delete next[path];
    else next[path] = before;
  }
  repo.files = next;
  repo.index = {};
  for (const [path, content] of Object.entries(next)) repo.index[path] = storeBlob(repo, content);
  repo.dirs = dirsFromFiles(repo.files);
  const tree = writeTree(repo, repo.index);
  const message = `Revert "${firstLine(obj.message)}"`;
  const commit = storeCommit(repo, tree, headSha(repo) ? [headSha(repo)!] : [], message);
  moveBranchTo(repo, commit);
  logRef(repo, commit, `revert: ${message}`);
  return success(`[${branchName(repo) ?? "HEAD"} ${commit.slice(0, 7)}] ${message}`, "Revert added a new commit that undoes an older one. The original commit is still in the history.");
}

function gitRm(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  const cached = args.includes("--cached");
  const paths = args.filter((a) => !a.startsWith("-"));
  if (paths.length === 0) return fail("usage: git rm <file>");
  for (const input of paths) {
    const path = normalizePath(input);
    if (!path || (!(path in repo.index) && !(path in flattenCommit(repo, headSha(repo))))) {
      return fail(`fatal: pathspec '${input}' did not match any files`);
    }
    delete repo.index[path];
    if (!cached) delete repo.files[path];
  }
  return success("", cached ? "Removed from the index only. The working tree file is now untracked." : "Removed the file from the index and the working tree. Commit to record the deletion.");
}

function gitMv(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  if (args.length < 2) return fail("usage: git mv <from> <to>");
  return cmdCopyMove(repo, "mv", args);
}

function gitStash(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  const sub = args[0] && !args[0].startsWith("-") ? args[0] : "push";
  if (sub === "list") {
    if (repo.stash.length === 0) return success("", "The stash stack is empty.");
    return success(repo.stash.map((entry, i) => `stash@{${i}}: ${entry.message}`).join("\n"), "Stash is a stack of saved work that is not a commit on your branch.");
  }
  if (sub === "pop" || sub === "apply") return stashApply(repo, sub === "pop", stashRefIndex(args[1]));
  if (sub === "drop") {
    const idx = stashRefIndex(args[1]);
    if (!repo.stash[idx]) return fail(`No stash entries found. stash@{${idx}} is empty.`);
    repo.stash.splice(idx, 1);
    return success(`Dropped stash@{${idx}}`, "That saved work was discarded. The other stash entries stayed.");
  }
  const changes = computeStatus(repo).filter((c) => c.staged !== "?" && (c.staged !== " " || (c.work !== " " && c.work !== "?")));
  if (changes.length === 0) return fail("No local changes to save", "Stash only stores tracked edits. There are none right now.");
  const mFlag = args.indexOf("-m");
  const custom = mFlag >= 0 ? args[mFlag + 1] : null;
  const sha = headSha(repo);
  const obj = sha ? repo.objects[sha] : null;
  const summary = obj?.type === "commit" ? `${sha!.slice(0, 7)} ${firstLine(obj.message)}` : "unborn";
  repo.stash.unshift({
    message: custom ? `On ${branchName(repo) ?? "HEAD"}: ${custom}` : `WIP on ${branchName(repo) ?? "HEAD"}: ${summary}`,
    files: { ...repo.files },
    index: { ...repo.index },
    head: sha,
  });
  if (sha) replaceWithCommit(repo, sha);
  return success(`Saved working directory and index state ${repo.stash[0].message}`, "Your tracked edits left the working tree and wait on the stash stack. Untracked files stay where they are.");
}

function stashApply(repo: Repo, pop: boolean, idx = 0): Outcome {
  const entry = repo.stash[idx];
  if (!entry) return fail("No stash entries found.");
  if (computeStatus(repo).some((c) => c.staged !== " " || (c.work !== " " && c.work !== "?"))) {
    return fail(
      "error: Your local changes would be overwritten by stash pop.\nPlease commit or stash them.",
      "The working tree is not clean, so GitQuest will not mix the stash back in.",
    );
  }
  repo.files = { ...entry.files };
  repo.index = { ...entry.index };
  repo.dirs = dirsFromFiles(repo.files);
  if (pop) repo.stash.splice(idx, 1);
  return success(pop ? `Dropped stash@{${idx}}` : `Applied stash@{${idx}}`, "The saved edits are back in the working tree and index.");
}

function gitTag(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  const del = args.indexOf("-d");
  if (del >= 0) {
    const name = args[del + 1];
    if (!name || !repo.refs[`refs/tags/${name}`]) return fail(`error: tag '${name ?? ""}' not found`);
    delete repo.refs[`refs/tags/${name}`];
    return success(`Deleted tag '${name}'`, "The tag label is gone. The commit it pointed at remains.");
  }
  const annotated = args.includes("-a");
  const messageAt = args.indexOf("-m");
  const messageText = messageAt >= 0 ? args[messageAt + 1] : undefined;
  const names = args.filter((arg) => !arg.startsWith("-") && arg !== messageText);
  if (names.length === 0) {
    const tags = Object.keys(repo.refs)
      .filter((ref) => ref.startsWith("refs/tags/"))
      .map((ref) => ref.slice("refs/tags/".length))
      .sort();
    return success(tags.join("\n"), "Tags are names stuck to a commit. They do not move when you add new commits.");
  }
  const name = names[0];
  const sha = headSha(repo);
  if (!sha) return fail("fatal: Failed to resolve 'HEAD' as a valid ref.");
  if (!validRefName(name)) return fail(`fatal: '${name}' is not a valid tag name`);
  if (repo.refs[`refs/tags/${name}`]) return fail(`fatal: tag '${name}' already exists`);
  if (annotated) {
    const message = args[args.indexOf("-m") + 1] || name;
    const tagger = `${repo.config.name} <${repo.config.email}> ${repo.clock} +0000`;
    const content = `object ${sha}\ntype commit\ntag ${name}\ntagger ${tagger}\n\n${message}\n`;
    const hash = sha1(`tag ${content.length}\0${content}`);
    repo.objects[hash] = { type: "tag", target: sha, name, message, tagger, time: repo.clock };
    repo.clock += 60;
    repo.refs[`refs/tags/${name}`] = hash;
    return success("", `Annotated tag ${name} points at ${sha.slice(0, 7)} and stores a message of its own.`);
  }
  repo.refs[`refs/tags/${name}`] = sha;
  return success("", `Lightweight tag ${name} is just another name for commit ${sha.slice(0, 7)}.`);
}

function gitRemote(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  if (args.length === 0) return success(Object.keys(repo.remotes).join("\n"));
  if (args[0] === "-v" || args[0] === "--verbose") {
    const lines = Object.entries(repo.remotes).flatMap(([name, remote]) => [`${name}\t${remote.url} (fetch)`, `${name}\t${remote.url} (push)`]);
    return success(lines.join("\n"), "A remote is a nickname for another repository. In GitQuest that other repository is simulated on this machine.");
  }
  if (args[0] === "add") {
    const name = args[1];
    const url = args[2];
    if (!name || !url) return fail("usage: git remote add <name> <url>");
    if (repo.remotes[name]) return fail(`error: remote ${name} already exists.`);
    const seeded = repo.catalog[url];
    repo.remotes[name] = seeded ? structuredClone(seeded) : { url, objects: {}, refs: {} };
    delete repo.catalog[url];
    return success("", `Remote ${name} now means ${url}. Nothing was copied until you fetch or push.`);
  }
  if (args[0] === "get-url") {
    const remote = args[1] ? repo.remotes[args[1]] : undefined;
    if (!remote) return fail(`error: No such remote '${args[1] ?? ""}'`);
    return success(remote.url, "This is the URL stored for that remote nickname. It is not contacted from the browser.");
  }
  if (args[0] === "rename") {
    const from = args[1];
    const to = args[2];
    if (!from || !to) return fail("usage: git remote rename <old> <new>");
    if (!repo.remotes[from]) return fail(`error: No such remote: '${from}'`);
    if (repo.remotes[to]) return fail(`error: remote ${to} already exists.`);
    repo.remotes[to] = repo.remotes[from];
    delete repo.remotes[from];
    const prefix = `refs/remotes/${from}/`;
    for (const ref of Object.keys(repo.refs)) {
      if (!ref.startsWith(prefix)) continue;
      repo.refs[`refs/remotes/${to}/${ref.slice(prefix.length)}`] = repo.refs[ref];
      delete repo.refs[ref];
    }
    for (const [branch, up] of Object.entries(repo.upstream)) {
      if (up.remote === from) repo.upstream[branch] = { remote: to, branch: up.branch };
    }
    return success("", `The remote nickname is now ${to}. Tracking branches moved with it.`);
  }
  if (args[0] === "remove" || args[0] === "rm") {
    const name = args[1];
    if (!name || !repo.remotes[name]) return fail(`error: No such remote: '${name ?? ""}'`);
    delete repo.remotes[name];
    return success("", `Removed the remote nickname ${name}.`);
  }
  return fail("usage: git remote [-v] | git remote add <name> <url>");
}

function cmdGh(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  if (args[0] !== "pr") return fail("usage: gh pr list | gh pr merge <branch>", "gh here is the stand-in for GitHub. It only merges a pushed branch into origin/main.");
  if (!args[1] || args[1] === "list" || args[1] === "status") {
    const open = listPullRequests(repo);
    if (open.length === 0) {
      return success("No open pull requests.", "Push a branch other than main. A pull request appears when origin can fast-forward main to that branch.");
    }
    return success(
      open.map((item) => `${item.branch} → main  ${item.sha.slice(0, 7)}`).join("\n"),
      "gh pr merge <branch> moves origin/main. Your local main stays where it is until you pull.",
    );
  }
  if (args[1] !== "merge") return fail("usage: gh pr list | gh pr merge <branch>");
  const remote = repo.remotes.origin;
  if (!remote) return fail("fatal: origin does not exist. git remote add origin <url> first.");
  const branch = args[2] ?? listPullRequests(repo)[0]?.branch;
  if (!branch) return fail("no pull request to merge", "Push a feature branch to origin first.");
  const sha = remote.refs[`refs/heads/${branch}`];
  const main = remote.refs["refs/heads/main"];
  if (!sha) return fail(`fatal: origin has no branch ${branch}. git push -u origin ${branch}`);
  if (!main) return fail("fatal: origin/main does not exist. Push main first.");
  if (sha === main) return success("Already merged.", "origin/main already points at that branch.");
  if (!reachableFromRemote(remote, main, sha)) {
    return fail(
      `! ${branch} cannot fast-forward origin/main`,
      "This sandbox merges a pull request only when main can slide forward. Update the branch and push again.",
    );
  }
  remote.refs["refs/heads/main"] = sha;
  return success(
    `Merged pull request: ${branch} → origin/main (${sha.slice(0, 7)})`,
    "Origin moved. Your checkout did not. git switch main, then git pull, to bring the merge home.",
  );
}

function gitPush(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  if (args.includes("--force") || args.includes("-f")) {
    return fail("fatal: force push is disabled in GitQuest.", "Rewriting published history is a team decision. This sandbox refuses --force so you practice a normal fast-forward push.");
  }
  const positional = args.filter((a) => !a.startsWith("-"));
  if (args.includes("--delete") || args.includes("-d")) {
    const remoteName = positional[0];
    const branch = positional[1];
    if (!remoteName || !branch) return fail("usage: git push <remote> --delete <branch>");
    const remote = repo.remotes[remoteName];
    if (!remote) return fail(`fatal: '${remoteName}' does not appear to be a git repository`);
    const ref = `refs/heads/${branch}`;
    if (!remote.refs[ref]) return fail(`error: unable to delete '${branch}': remote ref does not exist`);
    delete remote.refs[ref];
    delete repo.refs[`refs/remotes/${remoteName}/${branch}`];
    return success(` - [deleted]         ${branch}`, "The branch is gone from the simulated remote. Your local branch, if you still have one, was not deleted.");
  }
  if (args.includes("--tags")) {
    const remoteName = positional[0] ?? "origin";
    const remote = repo.remotes[remoteName];
    if (!remote) return fail(`fatal: '${remoteName}' does not appear to be a git repository`);
    const lines: string[] = [];
    for (const [ref, target] of Object.entries(repo.refs)) {
      if (!ref.startsWith("refs/tags/")) continue;
      copyObjects(repo.objects, peel(repo, target), remote.objects);
      remote.refs[ref] = target;
      const name = ref.slice("refs/tags/".length);
      lines.push(` * [new tag]         ${name} -> ${name}`);
    }
    return success(lines.join("\n"), "Every local tag was copied to the remote. Tags do not move when you make new commits.");
  }
  if (positional[1] && repo.refs[`refs/tags/${positional[1]}`]) {
    const remoteName = positional[0];
    const tag = positional[1];
    const remote = remoteName ? repo.remotes[remoteName] : undefined;
    if (!remoteName || !remote) return fail(`fatal: '${remoteName ?? ""}' does not appear to be a git repository`);
    const target = repo.refs[`refs/tags/${tag}`];
    copyObjects(repo.objects, peel(repo, target), remote.objects);
    remote.refs[`refs/tags/${tag}`] = target;
    return success(` * [new tag]         ${tag} -> ${tag}`, "The tag now exists on the remote and still points at the same commit.");
  }
  const setUpstream = args.includes("-u") || args.includes("--set-upstream");
  const branch = branchName(repo);
  if (!branch) return fail("fatal: You are not currently on a branch.", "Create or switch to a branch before pushing.");
  const sha = headSha(repo);
  if (!sha) return fail("error: src refspec does not match any existing object");
  let remoteName = repo.upstream[branch]?.remote;
  let remoteBranch = repo.upstream[branch]?.branch ?? branch;
  if (positional[0]) remoteName = positional[0];
  if (positional[1]) remoteBranch = positional[1];
  if (!remoteName) return fail("fatal: No configured push destination.\nEither specify the URL from the command-line or configure a remote.", "Example: git push -u origin main");
  const remote = repo.remotes[remoteName];
  if (!remote) return fail(`fatal: '${remoteName}' does not appear to be a git repository`);
  const remoteRef = `refs/heads/${remoteBranch}`;
  const currentRemote = remote.refs[remoteRef];
  if (currentRemote && currentRemote !== sha && !reachableFromRemote(remote, currentRemote, sha)) {
    return fail(
      `! [rejected] ${branch} -> ${remoteBranch} (non-fast-forward)\nhint: Updates were rejected because the remote contains work that you do not have locally.`,
      "Someone else committed to the remote. git pull first, then push.",
    );
  }
  copyObjects(repo.objects, sha, remote.objects);
  remote.refs[remoteRef] = sha;
  repo.refs[`refs/remotes/${remoteName}/${remoteBranch}`] = sha;
  if (setUpstream || !repo.upstream[branch]) {
    if (setUpstream) repo.upstream[branch] = { remote: remoteName, branch: remoteBranch };
  }
  const created = !currentRemote;
  return success(
    `${created ? ` * [new branch]      ${branch} -> ${remoteBranch}` : `   ${currentRemote?.slice(0, 7)}..${sha.slice(0, 7)}  ${branch} -> ${remoteBranch}`}${setUpstream ? `\nbranch '${branch}' set up to track '${remoteName}/${remoteBranch}'.` : ""}`,
    "Push copied your commits to the simulated remote and moved its branch. Your local commits were not changed.",
  );
}

function reachableFromRemote(remote: RemoteRepo, ancestor: string, tip: string) {
  const seen = new Set<string>();
  const stack = [tip];
  while (stack.length) {
    const cur = stack.pop();
    if (!cur || seen.has(cur)) continue;
    if (cur === ancestor) return true;
    seen.add(cur);
    const obj = remote.objects[cur];
    if (obj?.type === "commit") stack.push(...obj.parents);
  }
  return false;
}

function gitFetch(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  const named = args.find((a) => !a.startsWith("-"));
  const current = branchName(repo);
  const name = named ?? (current ? repo.upstream[current]?.remote : undefined) ?? "origin";
  const remote = name ? repo.remotes[name] : undefined;
  if (!name || !remote) return fail(`fatal: '${name ?? "origin"}' does not appear to be a git repository`, "Add a remote first: git remote add origin <url>");
  const lines: string[] = [];
  for (const [ref, sha] of Object.entries(remote.refs)) {
    if (!ref.startsWith("refs/heads/")) continue;
    const branch = ref.slice("refs/heads/".length);
    const localRef = `refs/remotes/${name}/${branch}`;
    const prev = repo.refs[localRef];
    copyObjects(remote.objects, sha, repo.objects);
    repo.refs[localRef] = sha;
    if (prev === sha) lines.push(`   ${sha.slice(0, 7)}        ${branch} -> ${name}/${branch}`);
    else if (!prev) lines.push(` * [new branch]      ${branch} -> ${name}/${branch}`);
    else lines.push(`   ${prev.slice(0, 7)}..${sha.slice(0, 7)}  ${branch} -> ${name}/${branch}`);
  }
  return success(lines.join("\n"), "Fetch downloaded new remote commits and updated origin/* labels. Your own branch did not move.");
}

function gitPull(repo: Repo, args: string[]): Outcome {
  const fetched = gitFetch(repo, args);
  if (fetched.code !== 0) return fetched;
  const branch = branchName(repo);
  if (!branch) return fail("You are not currently on a branch.");
  const positional = args.filter((a) => !a.startsWith("-"));
  const remoteName = positional[0] ?? repo.upstream[branch]?.remote ?? "origin";
  const remoteBranch = positional[1] ?? repo.upstream[branch]?.branch ?? branch;
  const remoteSha = repo.refs[`refs/remotes/${remoteName}/${remoteBranch}`];
  if (!remoteSha) return fail(`There is no tracking information for the current branch.`, "Fetch did not find a matching branch on the remote.");
  if (!repo.upstream[branch]) repo.upstream[branch] = { remote: remoteName, branch: remoteBranch };
  if (remoteSha === headSha(repo)) {
    return success(`${fetched.stdout}Already up to date.`, "Pull is fetch plus integrate. The remote had nothing new.");
  }
  const merged = gitMerge(repo, [remoteSha]);
  return {
    code: merged.code,
    stdout: `${fetched.stdout}${merged.stdout}`,
    stderr: merged.stderr,
    explanation: `Pull fetched from ${remoteName}, then integrated ${remoteName}/${remoteBranch}. ${merged.explanation ?? ""}`.trim(),
  };
}

function gitClone(repo: Repo, args: string[]): Outcome {
  if (repo.initialized || Object.keys(repo.files).length || repo.dirs.length) {
    return fail("fatal: destination path '.' already exists and is not an empty directory.");
  }
  const positional = args.filter((a) => !a.startsWith("-"));
  const url = positional[0];
  const dir = positional[1] ?? ".";
  if (!url) return fail("usage: git clone <url> [directory]");
  const seeded = repo.catalog[url];
  if (!seeded) {
    return fail(
      `fatal: repository '${url}' does not exist`,
      "GitQuest remotes are simulated. Use the URL from the lesson, usually /remotes/origin.git.",
    );
  }
  repo.initialized = true;
  repo.remotes.origin = structuredClone(seeded);
  delete repo.catalog[url];
  for (const [ref, sha] of Object.entries(seeded.refs)) {
    if (!ref.startsWith("refs/heads/")) continue;
    copyObjects(seeded.objects, sha, repo.objects);
    const branch = ref.slice("refs/heads/".length);
    repo.refs[`refs/heads/${branch}`] = sha;
    repo.refs[`refs/remotes/origin/${branch}`] = sha;
  }
  const main = repo.refs["refs/heads/main"] ? "main" : Object.keys(repo.refs).find((ref) => ref.startsWith("refs/heads/"))?.slice("refs/heads/".length);
  if (!main) return fail("warning: remote has no branches");
  repo.head = { type: "branch", name: main };
  replaceWithCommit(repo, repo.refs[`refs/heads/${main}`]);
  repo.upstream[main] = { remote: "origin", branch: main };
  return success(`Cloning into '${dir}'...\nbranch '${main}' set up to track 'origin/${main}'.`, "Clone copied the remote repository into this folder and checked out its default branch. GitQuest keeps a single working tree, so the checkout lands here even when you pass a directory name.");
}

function gitReflog(repo: Repo): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  if (repo.reflog.length === 0 && Object.keys(repo.lost).length === 0) return success("", "Reflog is empty. It records where HEAD has been: commits, checkouts, resets.");
  const lines = repo.reflog.map((entry, i) => `${entry.sha.slice(0, 7)} HEAD@{${i}}: ${entry.action}`);
  for (const [name, shas] of Object.entries(repo.lost)) {
    shas.forEach((sha, i) => lines.push(`${sha.slice(0, 7)} ${name}@{${i}}: branch: deleted ${name}`));
  }
  return success(
    lines.join("\n"),
    "Reflog is your safety net. HEAD@{n} is a recent position of HEAD. A deleted branch can be recreated from name@{0}.",
  );
}

function gitConfig(repo: Repo, args: string[]): Outcome {
  const rest = args.filter((a) => a !== "--global" && a !== "--local");
  if (rest.includes("--list") || rest.length === 0) {
    const lines = [`user.name=${repo.config.name}`, `user.email=${repo.config.email}`];
    for (const [name, value] of Object.entries(repo.aliases).sort(([a], [b]) => a.localeCompare(b))) {
      lines.push(`alias.${name}=${value}`);
    }
    return success(lines.join("\n"), "This identity is stored with the sandbox repository and written into new commits. Aliases are shortcuts for other git commands.");
  }
  const key = rest[0];
  const value = rest.slice(1).join(" ");
  if (key.startsWith("alias.")) {
    const name = key.slice("alias.".length);
    if (!name) return fail("usage: git config alias.<name> <expansion>");
    if (!value) return success(repo.aliases[name] ?? "", repo.aliases[name] ? null : "That alias is not set.");
    repo.aliases[name] = value;
    return success("", `git ${name} now expands to git ${value}.`);
  }
  if (key !== "user.name" && key !== "user.email") {
    return fail(`error: GitQuest only stores user.name and user.email (got ${key}).`);
  }
  if (!value) return success(key === "user.name" ? repo.config.name : repo.config.email);
  if (key === "user.name") repo.config.name = value;
  else repo.config.email = value;
  return success("", `Future commits will be authored as ${repo.config.name} <${repo.config.email}>.`);
}

function gitRevParse(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  if (args.includes("--is-inside-work-tree")) return success("true");
  const rev = args.find((a) => !a.startsWith("-")) ?? "HEAD";
  const sha = resolveRev(repo, rev);
  if (!sha) return fail(`fatal: ambiguous argument '${rev}': unknown revision`);
  return success(sha, "rev-parse prints the full commit id that a name currently points at.");
}

function hookRejects(repo: Repo) {
  const hook = repo.hooks["pre-commit"] ?? "";
  if (!hook.includes("TODO-FAIL")) return false;
  return Object.values(repo.index).some((hash) => blob(repo, hash).includes("TODO-FAIL"));
}

function stashRefIndex(arg: string | undefined) {
  if (!arg) return 0;
  const match = /stash@\{(\d+)\}/.exec(arg) ?? /^(\d+)$/.exec(arg);
  return match ? Number(match[1]) : 0;
}

function textChanged(repo: Repo, parent: string | null, sha: string, needle: string, regex: boolean) {
  const count = (files: Record<string, string>) => {
    let total = 0;
    for (const text of Object.values(files)) {
      if (!needle) continue;
      if (regex) {
        try {
          total += text.match(new RegExp(needle, "g"))?.length ?? 0;
        } catch {
          total += text.split(needle).length - 1;
        }
      } else total += text.split(needle).length - 1;
    }
    return total;
  };
  return count(flattenCommit(repo, parent)) !== count(flattenCommit(repo, sha));
}

function textLines(content: string) {
  if (!content) return [];
  return (content.endsWith("\n") ? content.slice(0, -1) : content).split("\n");
}

function gitBlame(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  const input = args.find((arg) => !arg.startsWith("-"));
  if (!input) return fail("usage: git blame <file>");
  const path = normalizePath(input);
  const sha = headSha(repo);
  if (!path || !sha) return fail("fatal: no such path", "Blame reads a file from HEAD. Commit it first.");
  const current = flattenCommit(repo, sha);
  if (!(path in current)) return fail(`fatal: no such path ${input} in HEAD`);
  const lines = textLines(current[path]);
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    let blamed = sha;
    let guardCount = 0;
    while (guardCount++ < 200) {
      const obj = repo.objects[blamed];
      if (!obj || obj.type !== "commit" || obj.parents.length === 0) break;
      const parentFile = flattenCommit(repo, obj.parents[0])[path];
      if (parentFile === undefined) break;
      if (textLines(parentFile)[i] !== lines[i]) break;
      blamed = obj.parents[0];
    }
    const obj = repo.objects[blamed];
    const author = obj?.type === "commit" ? obj.author.split(" <")[0] : "unknown";
    out.push(`${blamed.slice(0, 7)} (${author} ${i + 1}) ${lines[i]}`);
  }
  return success(out.join("\n"), `Each line is labeled with the commit that last set it in ${path}.`);
}

function gitMergeBase(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  const names = args.filter((arg) => !arg.startsWith("-"));
  if (names.length < 2) return fail("usage: git merge-base <a> <b>");
  const left = resolveRev(repo, names[0]);
  const right = resolveRev(repo, names[1]);
  if (!left || !right) return fail("fatal: Not a valid object name");
  const base = mergeBase(repo, left, right);
  if (!base) return fail("fatal: no merge base", "Those commits do not share an ancestor in this repository.");
  return success(base, "The merge base is the best common ancestor. Merge and rebase both start their comparison there.");
}

function captureBackup(repo: Repo): Backup {
  const branch = branchName(repo);
  return {
    files: { ...repo.files },
    index: { ...repo.index },
    dirs: [...repo.dirs],
    head: repo.head.type === "branch" ? { type: "branch", name: repo.head.name } : { type: "detached", sha: repo.head.sha },
    branch,
    branchSha: branch ? (repo.refs[`refs/heads/${branch}`] ?? null) : null,
  };
}

function restoreBackup(repo: Repo, backup: Backup) {
  repo.files = { ...backup.files };
  repo.index = { ...backup.index };
  repo.dirs = [...backup.dirs];
  repo.head = backup.head.type === "branch" ? { type: "branch", name: backup.head.name } : { type: "detached", sha: backup.head.sha };
  if (backup.branch && backup.branchSha) repo.refs[`refs/heads/${backup.branch}`] = backup.branchSha;
  repo.conflicts = [];
  repo.merging = null;
  repo.mergeBackup = null;
}

function checkoutExact(repo: Repo, sha: string) {
  replaceWithCommit(repo, sha);
  repo.head = { type: "detached", sha };
}

function replayList(repo: Repo, tip: string, upstream: string): { commits: string[] } | { error: string } {
  const stop = reachable(repo, upstream);
  const stack: string[] = [];
  let sha: string | null = tip;
  const seen = new Set<string>();
  while (sha && !stop.has(sha) && !seen.has(sha)) {
    seen.add(sha);
    const obj: Obj | undefined = repo.objects[sha];
    if (!obj || obj.type !== "commit") break;
    if (obj.parents.length > 1) return { error: "GitQuest rebase skips merge commits. Rebase a linear branch, or merge instead." };
    stack.push(sha);
    sha = obj.parents[0] ?? null;
  }
  return { commits: stack.reverse() };
}

function applyCommitDiff(
  repo: Repo,
  parentSha: string | null,
  commitSha: string,
  label: string,
): { ok: true; files: Record<string, string> } | { ok: false; files: Record<string, string>; conflicts: string[] } {
  const before = flattenCommit(repo, parentSha);
  const after = flattenCommit(repo, commitSha);
  const current = flattenCommit(repo, headSha(repo));
  const next: Record<string, string> = { ...current };
  const conflicts: string[] = [];
  const paths = new Set([...Object.keys(before), ...Object.keys(after)]);
  for (const path of paths) {
    const base = path in before ? before[path] : null;
    const changed = path in after ? after[path] : null;
    if (changed === base) continue;
    const now = path in current ? current[path] : null;
    if (now === base) {
      if (changed === null) delete next[path];
      else next[path] = changed;
      continue;
    }
    if (now === changed) continue;
    conflicts.push(path);
    const ours = now ?? "";
    const theirs = changed ?? "";
    const oursText = ours.endsWith("\n") || ours === "" ? ours : `${ours}\n`;
    const theirText = theirs.endsWith("\n") || theirs === "" ? theirs : `${theirs}\n`;
    next[path] = `<<<<<<< HEAD\n${oursText}=======\n${theirText}>>>>>>> ${label}\n`;
  }
  if (conflicts.length) return { ok: false, files: next, conflicts };
  return { ok: true, files: next };
}

function writeSnapshot(repo: Repo, files: Record<string, string>, parents: string[], message: string) {
  repo.files = files;
  repo.index = {};
  for (const [path, content] of Object.entries(files)) repo.index[path] = storeBlob(repo, content);
  repo.dirs = dirsFromFiles(repo.files);
  repo.conflicts = [];
  const tree = writeTree(repo, repo.index);
  const sha = storeCommit(repo, tree, parents, message);
  moveBranchTo(repo, sha);
  return sha;
}

function formatTodo(todo: RebaseTodo[]) {
  return todo.map((item, index) => `${index + 1} ${item.action} ${item.sha.slice(0, 7)} ${item.message}`).join("\n");
}

function gitRebase(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  if (args.includes("--abort")) {
    if (!repo.rebase) return fail("fatal: no rebase in progress");
    restoreBackup(repo, repo.rebase.backup);
    repo.rebase = null;
    return success("", "The rebase was cancelled. Branch, files, and index are back to where they started.");
  }
  if (args[0] === "set") return rebaseSet(repo, args.slice(1));
  if (args[0] === "move") return rebaseMove(repo, args.slice(1));
  if (args.includes("--continue")) return rebaseContinue(repo);
  if (repo.rebase) return fail("error: a rebase is already in progress. Continue it or abort it.");
  const dirty = computeStatus(repo).some((change) => change.staged !== "?" && (change.staged !== " " || (change.work !== " " && change.work !== "?")));
  if (dirty) return fail("error: cannot rebase: You have unstaged changes.", "Commit or stash before rebasing. Rebase rewrites commits and needs a clean tree.");
  const interactive = args.includes("-i") || args.includes("--interactive");
  const ontoAt = args.indexOf("--onto");
  let ontoRev = "";
  let upstreamRev = "";
  let branch = branchName(repo);
  if (ontoAt >= 0) {
    ontoRev = args[ontoAt + 1] ?? "";
    upstreamRev = args[ontoAt + 2] ?? "";
    if (args[ontoAt + 3]) branch = args[ontoAt + 3];
  } else {
    const names = args.filter((arg) => !arg.startsWith("-"));
    upstreamRev = names[0] ?? "";
    ontoRev = upstreamRev;
    if (names[1]) branch = names[1];
  }
  if (!ontoRev || !upstreamRev) return fail("usage: git rebase [-i] <upstream>  |  git rebase --onto <newbase> <upstream> <branch>");
  if (branch && branchName(repo) !== branch) {
    const switched = switchTo(repo, branch);
    if (switched.code !== 0) return switched;
  }
  const onto = resolveRev(repo, ontoRev);
  const upstream = resolveRev(repo, upstreamRev);
  const tip = branch ? repo.refs[`refs/heads/${branch}`] : headSha(repo);
  if (!onto || !upstream || !tip) return fail("fatal: invalid upstream");
  const listed = replayList(repo, tip, upstream);
  if ("error" in listed) return fail(listed.error);
  if (listed.commits.length === 0) {
    if (tip !== onto && reachable(repo, onto).has(tip)) {
      if (branch) repo.refs[`refs/heads/${branch}`] = onto;
      replaceWithCommit(repo, onto);
      if (branch) repo.head = { type: "branch", name: branch };
      logRef(repo, onto, `rebase (finish): ${ontoRev}`);
      return success(`Fast-forwarded to ${onto.slice(0, 7)}`, "There were no commits of your own to replay, so the branch slid forward.");
    }
    return success("Current branch is up to date.", "Rebase found nothing that is not already in the upstream.");
  }
  const todo: RebaseTodo[] = listed.commits.map((sha) => {
    const obj: Obj | undefined = repo.objects[sha];
    return { action: "pick", sha, message: obj?.type === "commit" ? firstLine(obj.message) : sha.slice(0, 7) };
  });
  repo.rebase = {
    onto,
    branch,
    todo,
    cursor: 0,
    backup: captureBackup(repo),
    conflict: false,
    pendingMessage: null,
    started: false,
  };
  if (interactive) {
    return success(
      `${formatTodo(todo)}\n\n# This is the todo list, oldest first. There is no editor here.\n# git rebase set <n> pick|squash|fixup|reword|drop [message]\n# git rebase move <from> <to>\n# git rebase --continue\n# git rebase --abort`,
      "Interactive rebase paused before rewriting anything. Change the plan, then continue. Squash and fixup fold a commit into the one above it.",
    );
  }
  return rebaseContinue(repo);
}

function rebaseSet(repo: Repo, args: string[]): Outcome {
  if (!repo.rebase || repo.rebase.started) return fail("fatal: no editable rebase todo. Run git rebase -i first, before --continue.");
  const index = Number(args[0]) - 1;
  const action = args[1];
  const item = repo.rebase.todo[index];
  if (!item || !action || !["pick", "squash", "fixup", "reword", "drop"].includes(action)) {
    return fail("usage: git rebase set <n> pick|squash|fixup|reword|drop [message]");
  }
  item.action = action as RebaseTodo["action"];
  if (args.length > 2) item.message = args.slice(2).join(" ");
  return success(formatTodo(repo.rebase.todo), "Updated the todo. Nothing has been rewritten yet.");
}

function rebaseMove(repo: Repo, args: string[]): Outcome {
  if (!repo.rebase || repo.rebase.started) return fail("fatal: no editable rebase todo.");
  const from = Number(args[0]) - 1;
  const to = Number(args[1]) - 1;
  const item = repo.rebase.todo[from];
  if (!item || to < 0 || to >= repo.rebase.todo.length) return fail("usage: git rebase move <from> <to>");
  repo.rebase.todo.splice(from, 1);
  repo.rebase.todo.splice(to, 0, item);
  return success(formatTodo(repo.rebase.todo), "Reordered the todo. Continue when the sequence is what you want published.");
}

function rebaseContinue(repo: Repo): Outcome {
  if (!repo.rebase) return fail("fatal: no rebase in progress");
  if (!repo.rebase.started) {
    checkoutExact(repo, repo.rebase.onto);
    repo.rebase.started = true;
  }
  if (repo.rebase.conflict) {
    if (repo.conflicts.length || Object.values(repo.files).some((text) => hasMarkers(text))) {
      return fail("error: you must edit all merge conflicts and then mark them as resolved using git add", "Remove the conflict markers, git add the files, then git rebase --continue.");
    }
    const message = repo.rebase.pendingMessage || "rebase";
    const parent = headSha(repo);
    const tree = writeTree(repo, repo.index);
    const sha = storeCommit(repo, tree, parent ? [parent] : [], message);
    moveBranchTo(repo, sha);
    repo.files = flattenCommit(repo, sha);
    repo.dirs = dirsFromFiles(repo.files);
    repo.rebase.conflict = false;
    repo.rebase.pendingMessage = null;
    repo.rebase.cursor += 1;
    logRef(repo, sha, "rebase (continue)");
  }
  return rebaseApply(repo);
}

function rebaseApply(repo: Repo): Outcome {
  const state = repo.rebase;
  if (!state) return fail("fatal: no rebase in progress");
  while (state.cursor < state.todo.length) {
    const item = state.todo[state.cursor];
    if (item.action === "drop") {
      state.cursor += 1;
      continue;
    }
    const obj = repo.objects[item.sha];
    if (!obj || obj.type !== "commit") return fail(`fatal: missing commit ${item.sha}`);
    const applied = applyCommitDiff(repo, obj.parents[0] ?? null, item.sha, item.sha.slice(0, 7));
    const message = item.action === "reword" ? item.message : firstLine(obj.message);
    if (!applied.ok) {
      repo.files = applied.files;
      repo.dirs = dirsFromFiles(repo.files);
      repo.conflicts = applied.conflicts;
      repo.index = {};
      for (const [path, content] of Object.entries(applied.files)) {
        if (!applied.conflicts.includes(path)) repo.index[path] = storeBlob(repo, content);
      }
      state.conflict = true;
      state.pendingMessage = item.action === "fixup" ? message : item.action === "reword" ? item.message : message;
      if (item.action === "squash" || item.action === "fixup") {
        const head = headSha(repo);
        const headObj = head ? repo.objects[head] : null;
        state.pendingMessage = item.action === "fixup" || !headObj || headObj.type !== "commit" ? message : `${headObj.message}\n\n${message}`;
      }
      return fail(
        `CONFLICT (content): could not apply ${item.sha.slice(0, 7)} ${message}\nResolve, then git rebase --continue.`,
        "The commit did not apply cleanly. Edit the file, git add it, then continue the rebase. Abort if you want the old history back.",
        true,
      );
    }
    const folding = item.action === "squash" || item.action === "fixup";
    const head = headSha(repo);
    const headObj = head ? repo.objects[head] : null;
    if (folding && headObj && headObj.type === "commit" && state.cursor > 0) {
      const folded = item.action === "fixup" ? headObj.message : `${headObj.message}\n\n${message}`;
      writeSnapshot(repo, applied.files, [...headObj.parents], folded);
    } else {
      writeSnapshot(repo, applied.files, head ? [head] : [], item.action === "reword" ? item.message : message);
    }
    state.cursor += 1;
  }
  const finalSha = headSha(repo);
  if (state.branch && finalSha) {
    repo.refs[`refs/heads/${state.branch}`] = finalSha;
    repo.head = { type: "branch", name: state.branch };
    logRef(repo, finalSha, `rebase (finish): returning to refs/heads/${state.branch}`);
  }
  repo.rebase = null;
  return success(
    finalSha ? `Successfully rebased and updated ${state.branch ?? "HEAD"}.\nHEAD is now at ${finalSha.slice(0, 7)}` : "Successfully rebased.",
    "The commits were replayed on the new base. Their hashes changed, because a commit's parent is part of its identity. The old ones remain in the reflog.",
  );
}

function gitCherryPick(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  if (args.includes("--abort")) {
    if (!repo.cherry) return fail("error: no cherry-pick in progress");
    restoreBackup(repo, repo.cherry.backup);
    repo.cherry = null;
    return success("", "Cherry-pick aborted. The branch is back where it was.");
  }
  if (args.includes("--continue")) return cherryContinue(repo);
  if (repo.cherry) return fail("error: cherry-pick already in progress");
  const names = args.filter((arg) => !arg.startsWith("-"));
  if (names.length === 0) return fail("usage: git cherry-pick <commit>...");
  const dirty = computeStatus(repo).some((change) => change.staged !== "?" && (change.staged !== " " || (change.work !== " " && change.work !== "?")));
  if (dirty) return fail("error: your local changes would be overwritten by cherry-pick.");
  const queue: { sha: string; message: string }[] = [];
  for (const name of names) {
    const sha = resolveRev(repo, name);
    const obj = sha ? repo.objects[sha] : null;
    if (!sha || !obj || obj.type !== "commit") return fail(`fatal: bad revision '${name}'`);
    if (obj.parents.length > 1) return fail("fatal: GitQuest cannot cherry-pick a merge commit.");
    queue.push({ sha, message: firstLine(obj.message) });
  }
  repo.cherry = { queue, backup: captureBackup(repo), conflict: false, pendingMessage: null };
  return cherryApply(repo);
}

function cherryContinue(repo: Repo): Outcome {
  const state = repo.cherry;
  if (!state) return fail("error: no cherry-pick in progress");
  if (repo.conflicts.length || Object.values(repo.files).some((text) => hasMarkers(text))) {
    return fail("error: you must edit all conflicts and git add them before git cherry-pick --continue");
  }
  const message = state.pendingMessage || state.queue[0]?.message || "cherry-pick";
  const parent = headSha(repo);
  const tree = writeTree(repo, repo.index);
  const sha = storeCommit(repo, tree, parent ? [parent] : [], message);
  moveBranchTo(repo, sha);
  repo.files = flattenCommit(repo, sha);
  repo.dirs = dirsFromFiles(repo.files);
  repo.conflicts = [];
  state.conflict = false;
  state.queue.shift();
  logRef(repo, sha, `cherry-pick: ${message}`);
  return cherryApply(repo);
}

function cherryApply(repo: Repo): Outcome {
  const state = repo.cherry;
  if (!state) return fail("error: no cherry-pick in progress");
  const notes: string[] = [];
  while (state.queue.length) {
    const item = state.queue[0];
    const obj = repo.objects[item.sha];
    if (!obj || obj.type !== "commit") return fail("fatal: missing commit");
    const applied = applyCommitDiff(repo, obj.parents[0] ?? null, item.sha, item.sha.slice(0, 7));
    if (!applied.ok) {
      repo.files = applied.files;
      repo.dirs = dirsFromFiles(repo.files);
      repo.conflicts = applied.conflicts;
      repo.index = {};
      for (const [path, content] of Object.entries(applied.files)) {
        if (!applied.conflicts.includes(path)) repo.index[path] = storeBlob(repo, content);
      }
      state.conflict = true;
      state.pendingMessage = item.message;
      return fail(
        `CONFLICT (content): cherry-pick ${item.sha.slice(0, 7)} ${item.message}\nFix conflicts and run git cherry-pick --continue.`,
        "Only this commit was copied, and it overlapped a line you already have. Resolve it like a merge conflict.",
        true,
      );
    }
    const parent = headSha(repo);
    const sha = writeSnapshot(repo, applied.files, parent ? [parent] : [], item.message);
    notes.push(`[${branchName(repo) ?? "HEAD"} ${sha.slice(0, 7)}] ${item.message}`);
    logRef(repo, sha, `cherry-pick: ${item.message}`);
    state.queue.shift();
  }
  repo.cherry = null;
  return success(notes.join("\n"), "Cherry-pick copied those commits onto your current branch as new commits. The other branch was not changed or merged.");
}

function gitBisect(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  const sub = args[0] ?? "start";
  if (sub === "reset") {
    if (!repo.bisect) return success("We are not bisecting.");
    restoreBackup(repo, repo.bisect.backup);
    repo.bisect = null;
    return success("", "Bisect ended. HEAD is back on the commit where you started.");
  }
  if (sub === "start") {
    const dirty = computeStatus(repo).some((change) => change.staged !== "?" && (change.staged !== " " || (change.work !== " " && change.work !== "?")));
    if (dirty) return fail("error: you need a clean work tree to start bisect.");
    repo.bisect = { good: null, bad: null, backup: captureBackup(repo), done: false };
    return success("status: waiting for both good and bad commits", "Next: git bisect bad on the broken commit, then git bisect good <older-commit>.");
  }
  if (sub === "good" || sub === "bad") {
    if (!repo.bisect) return fail("You need to start by running git bisect start");
    const sha = args[1] ? resolveRev(repo, args[1]) : headSha(repo);
    if (!sha) return fail(`fatal: bad revision '${args[1] ?? "HEAD"}'`);
    if (sub === "good") repo.bisect.good = sha;
    else repo.bisect.bad = sha;
    return stepBisect(repo);
  }
  if (sub === "run") {
    if (!repo.bisect?.good || !repo.bisect.bad) return fail("Mark one good commit and one bad commit before git bisect run.");
    let log = "";
    for (let guardCount = 0; repo.bisect && !repo.bisect.done && guardCount < 40; guardCount++) {
      const code = evalBisectTest(repo, args.slice(1));
      if (code === null) return fail("usage: git bisect run grep -q TEXT file    or    git bisect run ! grep -q TEXT file", "Exit 0 means good. Exit 1 means bad. A leading ! flips the test.");
      const sha = headSha(repo);
      if (!sha) return fail("fatal: bad HEAD");
      if (code === 0) repo.bisect.good = sha;
      else repo.bisect.bad = sha;
      log += `${sha.slice(0, 7)} is ${code === 0 ? "good" : "bad"}\n`;
      const stepped = stepBisect(repo);
      log += stepped.stdout;
      if (stepped.code !== 0) return { ...stepped, stdout: log };
    }
    return success(log, "The test decided good or bad at each step until one commit remained. That commit introduced the change the test looks for.");
  }
  return fail("usage: git bisect start | good | bad | run | reset");
}

function stepBisect(repo: Repo): Outcome {
  const state = repo.bisect;
  if (!state) return fail("fatal: no bisect in progress");
  if (!state.good || !state.bad) return success("status: waiting for both good and bad commits");
  const range = firstParentRange(repo, state.bad, state.good);
  if (range.length <= 1) {
    const sha = range[0] ?? state.bad;
    checkoutExact(repo, sha);
    state.done = true;
    const obj: Obj | undefined = repo.objects[sha];
    const message = obj?.type === "commit" ? firstLine(obj.message) : "";
    return success(`${sha.slice(0, 7)} is the first bad commit\n${message}`, "Every older commit you marked was good, and this one is the newest that is still bad. It introduced the bug.");
  }
  const mid = range[Math.floor(range.length / 2)];
  checkoutExact(repo, mid);
  const obj = repo.objects[mid];
  const message = obj?.type === "commit" ? firstLine(obj.message) : "";
  return success(`Bisecting: ${range.length} revisions left to test after this (roughly ${Math.ceil(Math.log2(range.length))} steps)\n[${mid.slice(0, 7)}] ${message}`, "HEAD is detached at the midpoint. Test it, then mark git bisect good or git bisect bad.");
}

function firstParentRange(repo: Repo, bad: string, good: string) {
  const list: string[] = [];
  let sha: string | null = bad;
  const seen = new Set<string>();
  while (sha && sha !== good && !seen.has(sha) && list.length < 500) {
    seen.add(sha);
    list.push(sha);
    const obj: Obj | undefined = repo.objects[sha];
    if (!obj || obj.type !== "commit") break;
    sha = obj.parents[0] ?? null;
  }
  return list;
}

function evalBisectTest(repo: Repo, args: string[]): number | null {
  const rest = [...args];
  let invert = false;
  if (rest[0] === "!") {
    invert = true;
    rest.shift();
  }
  if (rest[0] !== "grep" || rest[1] !== "-q" || rest.length < 4) return null;
  const file = normalizePath(rest[3]);
  if (!file) return null;
  const found = (repo.files[file] ?? "").includes(rest[2]);
  const code = found ? 0 : 1;
  return invert ? (code === 0 ? 1 : 0) : code;
}

function gitWorktree(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  if (args.length === 0 || args[0] === "list") {
    const head = headSha(repo);
    const lines = [`/home/learner/repo  ${head ? head.slice(0, 7) : "0000000"} [${branchName(repo) ?? "detached"}]`];
    for (const tree of repo.worktrees) lines.push(`${tree.path}  ${tree.sha.slice(0, 7)} [${tree.branch}]`);
    return success(lines.join("\n"), "Each worktree is another checkout of this repository. The main one stays here. Linked ones let you build a second branch without switching.");
  }
  if (args[0] !== "add") return fail("usage: git worktree list | git worktree add [-b <new>] <path> <branch>");
  const rest = args.slice(1);
  let path = "";
  let branch = "";
  let sha: string | null = null;
  if (rest[0] === "-b") {
    branch = rest[1] ?? "";
    path = rest[2] ?? "";
    const start = rest[3] ? resolveRev(repo, rest[3]) : headSha(repo);
    if (!branch || !path || !start) return fail("usage: git worktree add -b <new> <path> [<start>]");
    if (repo.refs[`refs/heads/${branch}`]) return fail(`fatal: a branch named '${branch}' already exists`);
    repo.refs[`refs/heads/${branch}`] = start;
    sha = start;
  } else {
    path = rest[0] ?? "";
    branch = rest[1] ?? "";
    if (!path || !branch) return fail("usage: git worktree add <path> <branch>");
    sha = repo.refs[`refs/heads/${branch}`] ?? null;
    if (!sha) return fail(`fatal: invalid reference: ${branch}`, "Create the branch first, then add a worktree that checks it out.");
  }
  if (repo.worktrees.some((tree) => tree.path === path)) return fail(`fatal: '${path}' is already registered as a worktree`);
  repo.worktrees.push({ path, branch, sha });
  return success(`Preparing worktree (checking out '${branch}')\nHEAD is now at ${sha.slice(0, 7)}`, "The linked worktree checks out that branch. This terminal stays in the main worktree, which did not move.");
}

function gitSubmodule(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  if (args[0] === "status" || args.length === 0) {
    if (repo.submodules.length === 0) return success("", "No submodules are recorded. A submodule is another repository pinned inside this one.");
    return success(repo.submodules.map((item) => ` ${item.path} ${item.url}`).join("\n"));
  }
  if (args[0] !== "add") return fail("usage: git submodule add <url> <path> | git submodule status");
  const url = args[1];
  const path = args[2] ? normalizePath(args[2]) : null;
  if (!url || !path) return fail("usage: git submodule add <url> <path>");
  const remote = repo.catalog[url];
  const main = remote?.refs["refs/heads/main"];
  const files: Record<string, string> = {};
  if (remote && main) {
    copyObjects(remote.objects, main, repo.objects);
    for (const [file, content] of Object.entries(flattenCommit(repo, main))) files[`${path}/${file}`] = content;
  } else {
    files[`${path}/README.md`] = `# ${path}\n`;
  }
  for (const [file, content] of Object.entries(files)) {
    repo.files[file] = content;
    rememberDirs(repo, file);
    repo.index[file] = storeBlob(repo, content);
  }
  const block = `[submodule "${path}"]\n\tpath = ${path}\n\turl = ${url}\n`;
  const current = repo.files[".gitmodules"] ?? "";
  repo.files[".gitmodules"] = current.includes(`path = ${path}\n`) ? current : `${current}${block}`;
  repo.index[".gitmodules"] = storeBlob(repo, repo.files[".gitmodules"]);
  repo.submodules.push({ path, url });
  return success(`Cloning into '${path}'...\n`, "The submodule's files were checked out and staged, and .gitmodules records the URL. Commit both so teammates can clone the same pin.");
}

function gitCountObjects(repo: Repo): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  const count = Object.keys(repo.objects).length;
  const bytes = Object.values(repo.objects).reduce((sum, obj) => sum + JSON.stringify(obj).length, 0);
  return success(
    `count: ${count}\nsize: ${Math.max(1, Math.round(bytes / 1024))}\nin-pack: 0\npacks: 0\nsize-pack: 0\nprune-packable: 0`,
    "count is how many loose objects the database holds: blobs, trees, and commits. This sandbox does not pack them.",
  );
}

function gitRevList(repo: Repo, args: string[]): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  const shas = new Set<string>();
  for (const sha of Object.values(repo.refs)) for (const item of reachable(repo, peel(repo, sha))) shas.add(item);
  const head = headSha(repo);
  if (head) for (const item of reachable(repo, head)) shas.add(item);
  const ordered = [...shas].sort();
  if (args.includes("--count")) return success(String(ordered.length), "This is how many commits are reachable from your refs.");
  return success(ordered.join("\n"), "rev-list prints commit ids. Scripts and bisect use it to walk history without the decoration of git log.");
}

function gitVerifyPack(repo: Repo): Outcome {
  const guard = requireRepo(repo);
  if (guard) return guard;
  const lines = Object.entries(repo.objects)
    .slice(0, 40)
    .map(([sha, obj]) => `${sha.slice(0, 12)} ${obj.type}`);
  const extra = Object.keys(repo.objects).length - lines.length;
  return success(`${lines.join("\n")}${extra > 0 ? `\n... ${extra} more objects` : ""}`, "verify-pack lists objects Git has stored. A blob is file contents, a tree is a directory, a commit points at a tree.");
}

function expandGlobs(repo: Repo, argv: { text: string; quoted: boolean }[]) {
  const out: string[] = [];
  for (const token of argv) {
    if (!token.quoted && /[*?]/.test(token.text)) {
      const regex = new RegExp(`^${token.text.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*").replace(/\?/g, "[^/]")}$`);
      const hits = Object.keys(repo.files).filter((file) => regex.test(file) || regex.test(file.split("/").pop() ?? file));
      if (hits.length) {
        out.push(...hits.sort());
        continue;
      }
    }
    out.push(token.text);
  }
  return out;
}

type Word = { text: string; quoted: boolean };
type Step = {
  argv: Word[];
  pipes: string[][];
  redirect: { path: string; append: boolean } | null;
  cont: "&&" | ";" | null;
};

function parseLine(input: string): { steps: Step[]; error?: string; explanation?: string } {
  if (input.includes("$(") || input.includes("`")) {
    return {
      steps: [],
      error: "command substitution is disabled\n",
      explanation: "GitQuest does not run $(...) or backticks. Type the command itself.",
    };
  }
  const allowParent = /^\s*git\s+worktree\b/.test(input);
  if ((!allowParent && input.includes("../")) || /(^|\s)\/(etc|proc|sys|dev|var)\b/.test(input)) {
    return {
      steps: [],
      error: "path escapes the sandbox\n",
      explanation: "Commands stay inside ~/repo. Paths like ../ and /etc are rejected.",
    };
  }
  const tokens: ({ k: "word"; word: Word } | { k: "op"; op: "&&" | ";" | "|" | ">" | ">>" })[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch === " " || ch === "\t") {
      i += 1;
      continue;
    }
    if (ch === "#" ) break;
    if (ch === "&") {
      if (input[i + 1] !== "&") return { steps: [], error: "single & is not supported\n", explanation: "Use && to chain commands, or ; to run them regardless of errors." };
      tokens.push({ k: "op", op: "&&" });
      i += 2;
      continue;
    }
    if (ch === ";") {
      tokens.push({ k: "op", op: ";" });
      i += 1;
      continue;
    }
    if (ch === "|") {
      tokens.push({ k: "op", op: "|" });
      i += 1;
      continue;
    }
    if (ch === ">") {
      const append = input[i + 1] === ">";
      tokens.push({ k: "op", op: append ? ">>" : ">" });
      i += append ? 2 : 1;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let text = "";
      i += 1;
      while (i < input.length && input[i] !== quote) {
        if (input[i] === "\\" && quote === '"' && i + 1 < input.length) {
          text += input[i + 1];
          i += 2;
          continue;
        }
        text += input[i];
        i += 1;
      }
      if (input[i] !== quote) return { steps: [], error: "unclosed quote\n", explanation: "Finish the quote, for example git commit -m \"Add hello\"." };
      i += 1;
      tokens.push({ k: "word", word: { text, quoted: true } });
      continue;
    }
    let text = "";
    while (i < input.length && !" \t;&|>#".includes(input[i])) text += input[i++];
    tokens.push({ k: "word", word: { text, quoted: false } });
  }

  const steps: Step[] = [];
  let argv: Word[] = [];
  let pipes: string[][] = [];
  let piping: string[] | null = null;
  let redirect: Step["redirect"] = null;
  const flush = (cont: Step["cont"]) => {
    if (piping) {
      pipes.push(piping);
      piping = null;
    }
    if (argv.length === 0 && pipes.length === 0 && !redirect) return;
    steps.push({ argv, pipes, redirect, cont });
    argv = [];
    pipes = [];
    redirect = null;
  };
  for (let t = 0; t < tokens.length; t++) {
    const token = tokens[t];
    if (token.k === "op" && (token.op === "&&" || token.op === ";")) {
      flush(token.op);
      continue;
    }
    if (token.k === "op" && token.op === "|") {
      if (piping) pipes.push(piping);
      piping = [];
      continue;
    }
    if (token.k === "op" && (token.op === ">" || token.op === ">>")) {
      const next = tokens[++t];
      if (!next || next.k !== "word") return { steps: [], error: "syntax error near redirection\n" };
      redirect = { path: next.word.text, append: token.op === ">>" };
      continue;
    }
    if (token.k === "word") {
      if (piping) piping.push(token.word.text);
      else argv.push(token.word);
    }
  }
  flush(null);
  for (const step of steps) {
    for (const pipe of step.pipes) {
      if (!["head", "tail", "cat"].includes(pipe[0] ?? "")) {
        return {
          steps: [],
          error: `pipe to '${pipe[0] ?? ""}' is not allowed\n`,
          explanation: "You can pipe to head, tail, or cat. Example: git log --oneline | head -n 5",
        };
      }
    }
  }
  return { steps };
}

function applyPipe(stdout: string, argv: string[]): string | Outcome {
  const [cmd, ...args] = argv;
  if (cmd === "cat") return stdout;
  if (cmd !== "head" && cmd !== "tail") return fail(`pipe to '${cmd}' is not allowed`);
  let n = 10;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "-n") n = Number(args[++i] ?? "10");
    else if (/^-\d+$/.test(args[i])) n = Number(args[i].slice(1));
  }
  return sliceLines(stdout.endsWith("\n") ? stdout : `${stdout}\n`, cmd, Number.isFinite(n) ? n : 10);
}

function writeRedirect(repo: Repo, redirect: { path: string; append: boolean }, stdout: string): Outcome | null {
  const path = normalizePath(redirect.path);
  if (path === null || path === "") {
    return fail(`bash: ${redirect.path}: No such file or directory`, "Redirections stay inside the repository.");
  }
  if (path === ".git/hooks/pre-commit") {
    const prev = repo.hooks["pre-commit"] ?? "";
    repo.hooks["pre-commit"] = redirect.append ? prev + stdout : stdout;
    return null;
  }
  if (isDotGit(path)) return fail("refusing to redirect into .git");
  const parent = parentDir(path);
  if (parent && !directoryExists(repo, parent)) return fail(`bash: ${redirect.path}: No such file or directory`);
  const prev = repo.files[path] ?? "";
  repo.files[path] = redirect.append ? prev + stdout : stdout;
  rememberDirs(repo, path);
  return null;
}

export function normalizePath(input: string): string | null {
  let path = input.trim();
  if (path.startsWith("/home/learner/repo")) path = path.slice("/home/learner/repo".length);
  else if (path.startsWith("~/repo")) path = path.slice("~/repo".length);
  else if (path.startsWith("/")) return null;
  path = path.replace(/^\.\//, "");
  const parts: string[] = [];
  for (const part of path.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (parts.length === 0) return null;
      parts.pop();
      continue;
    }
    parts.push(part);
  }
  return parts.join("/");
}

function labelsBySha(repo: Repo) {
  const map = new Map<string, string[]>();
  const add = (sha: string, label: string) => {
    const list = map.get(sha) ?? [];
    list.push(label);
    map.set(sha, list);
  };
  const head = headSha(repo);
  if (repo.head.type === "branch" && head && repo.refs[`refs/heads/${repo.head.name}`] === head) {
    add(head, `HEAD -> ${repo.head.name}`);
  } else if (head && repo.head.type === "detached") add(head, "HEAD");
  for (const [ref, sha] of Object.entries(repo.refs)) {
    const peeled = peel(repo, sha);
    if (ref.startsWith("refs/heads/")) {
      const name = ref.slice("refs/heads/".length);
      if (!(repo.head.type === "branch" && name === repo.head.name)) add(peeled, name);
    } else if (ref.startsWith("refs/remotes/")) add(peeled, ref.slice("refs/remotes/".length));
    else if (ref.startsWith("refs/tags/")) add(peeled, `tag: ${ref.slice("refs/tags/".length)}`);
  }
  return map;
}

function branchList(repo: Repo): SnapBranch[] {
  const current = branchName(repo);
  const branches: SnapBranch[] = [];
  for (const [ref, sha] of Object.entries(repo.refs)) {
    if (ref.startsWith("refs/heads/")) {
      const name = ref.slice("refs/heads/".length);
      const up = repo.upstream[name];
      branches.push({
        name,
        sha,
        current: name === current,
        remote: false,
        upstream: up ? `${up.remote}/${up.branch}` : undefined,
      });
    } else if (ref.startsWith("refs/remotes/")) {
      branches.push({ name: ref.slice("refs/remotes/".length), sha, current: false, remote: true });
    }
  }
  return branches.sort((a, b) => Number(a.remote) - Number(b.remote) || a.name.localeCompare(b.name));
}

function collectCommits(repo: Repo) {
  const shas = new Set<string>();
  for (const sha of Object.values(repo.refs)) {
    for (const item of reachable(repo, peel(repo, sha))) shas.add(item);
  }
  if (repo.head.type === "detached") for (const item of reachable(repo, repo.head.sha)) shas.add(item);
  return [...shas].map((sha) => {
    const obj: Obj | undefined = repo.objects[sha];
    if (!obj || obj.type !== "commit") return null;
    return { sha, ...obj };
  }).filter((c): c is Extract<Obj, { type: "commit" }> & { sha: string } => !!c);
}

function visualStatus(repo: Repo, path: string, change: Change | undefined): FileVisual {
  if (repo.conflicts.includes(path)) return "conflict";
  if (!change) {
    if (ignored(repo, path)) return "ignored";
    return path in repo.index || path in flattenCommit(repo, headSha(repo)) ? "clean" : "untracked";
  }
  if (change.staged === "U" || change.work === "U") return "conflict";
  if (change.staged === "?" || change.work === "?") return ignored(repo, path) ? "ignored" : "untracked";
  if (change.work === "D" || change.staged === "D") return "deleted";
  if (change.staged === "A" || change.staged === "M") return change.work === " " ? "staged" : "modified";
  if (change.work === "M") return "modified";
  return "clean";
}

function workLabel(change: Change) {
  if (change.work === "?" || change.staged === "?") return "untracked";
  if (change.work === "D") return "deleted";
  if (change.work === "U") return "conflict";
  return "modified";
}

function stageLabel(change: Change) {
  if (change.staged === "A") return "added";
  if (change.staged === "D") return "deleted";
  if (change.staged === "U") return "conflict";
  return "staged";
}

function commitTouch(repo: Repo, sha: string | null) {
  if (!sha) return [];
  const obj = repo.objects[sha];
  if (!obj || obj.type !== "commit") return [];
  const parent = obj.parents[0] ?? null;
  const before = flattenCommit(repo, parent);
  const after = flattenCommit(repo, sha);
  const paths = new Set([...Object.keys(before), ...Object.keys(after)]);
  const out: { path: string; label: string }[] = [];
  for (const path of [...paths].sort()) {
    if (before[path] === after[path]) continue;
    if (!(path in before)) out.push({ path, label: "added" });
    else if (!(path in after)) out.push({ path, label: "deleted" });
    else out.push({ path, label: "updated" });
  }
  return out;
}
