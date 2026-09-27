import { fileAtRev, fileVersions, refsDiverged, remoteFile, type Repo, snapshot } from "@/lib/git/engine";

export type Rule =
  | { type: "initialized" }
  | { type: "branch"; name: string }
  | { type: "no_branch"; name: string }
  | { type: "head"; name: string }
  | { type: "file_exists"; path: string }
  | { type: "file_equals"; path: string; text: string }
  | { type: "head_contains"; path: string; text: string }
  | { type: "head_equals"; path: string; text: string }
  | { type: "ref_lacks"; ref: string; path: string; text: string }
  | { type: "status"; path: string; status: string }
  | { type: "clean" }
  | { type: "commits"; count: number }
  | { type: "commits_at_least"; count: number }
  | { type: "message"; text: string }
  | { type: "log_has"; text: string }
  | { type: "parents"; count: number }
  | { type: "not_merging" }
  | { type: "tag"; name: string }
  | { type: "stash_at_least"; count: number }
  | { type: "remote"; name: string }
  | { type: "remote_matches_head"; remote: string; branch: string }
  | { type: "tracking_matches_remote"; remote: string; branch: string }
  | { type: "ran"; pattern: string }
  | { type: "config_name"; text: string }
  | { type: "file_absent"; path: string }
  | { type: "head_absent"; path: string }
  | { type: "head_lacks"; path: string; text: string }
  | { type: "head_lines_at_least"; path: string; count: number }
  | { type: "work_contains"; path: string; text: string }
  | { type: "work_lines_at_least"; path: string; count: number }
  | { type: "ref_contains"; ref: string; path: string; text: string }
  | { type: "diverged"; a: string; b: string }
  | { type: "merging" }
  | { type: "stash_count"; count: number }
  | { type: "remote_matches_branch"; remote: string; branch: string }
  | { type: "remote_file_contains"; remote: string; branch: string; path: string; text: string }
  | { type: "no_message"; text: string }
  | { type: "head_message"; text: string }
  | { type: "hook"; name: string }
  | { type: "alias"; name: string }
  | { type: "worktree"; path: string }
  | { type: "submodule"; path: string }
  | { type: "not_rebasing" }
  | { type: "remote_absent"; name: string }
  | { type: "tag_on_remote"; remote: string; name: string }
  | { type: "tag_exists"; name: string }
  | { type: "remote_no_branch"; remote: string; branch: string };

export function checkRules(repo: Repo, history: string[], rules: Rule[]): string[] {
  const snap = snapshot(repo);
  const failures: string[] = [];
  for (const rule of rules) {
    const message = failReason(repo, snap, history, rule);
    if (message) failures.push(message);
  }
  return failures;
}

function failReason(
  repo: Repo,
  snap: ReturnType<typeof snapshot>,
  history: string[],
  rule: Rule,
): string | null {
  switch (rule.type) {
    case "initialized":
      return snap.initialized ? null : "This folder is not a Git repository yet. git init creates one.";
    case "branch":
      return snap.branches.some((b) => !b.remote && b.name === rule.name)
        ? null
        : `Branch ${rule.name} does not exist yet. git branch ${rule.name} creates the label without moving HEAD.`;
    case "no_branch":
      return snap.branches.some((b) => !b.remote && b.name === rule.name)
        ? `${rule.name} still exists. Delete a merged branch with git branch -d ${rule.name}.`
        : null;
    case "head":
      return snap.branch === rule.name
        ? null
        : `HEAD is on ${snap.branch ?? "no branch"}. Creating a branch does not move you there — git switch ${rule.name} does.`;
    case "file_exists":
      return rule.path in repo.files ? null : `Working tree has no ${rule.path}. Create it with touch or printf.`;
    case "file_equals":
      return repo.files[rule.path] === rule.text
        ? null
        : `${rule.path} is not back to the expected contents. git restore ${rule.path} discards unstaged edits.`;
    case "head_contains": {
      const head = fileVersions(repo, rule.path).head;
      return head?.includes(rule.text) ? null : `The latest commit does not contain "${rule.text}" in ${rule.path}. Stage the file, then commit.`;
    }
    case "head_equals": {
      const head = fileVersions(repo, rule.path).head;
      return head === rule.text ? null : `${rule.path} in HEAD is not the expected snapshot yet.`;
    }
    case "ref_lacks": {
      const text = fileAtRev(repo, rule.ref, rule.path) ?? "";
      return text.includes(rule.text) ? `${rule.ref} should not contain "${rule.text}" in ${rule.path}. Commit that change on the other branch.` : null;
    }
    case "status": {
      const file = snap.files.find((item) => item.path === rule.path);
      return file?.status === rule.status
        ? null
        : `${rule.path} is ${file?.status ?? "missing"}, not ${rule.status}. Check git status and use add, restore, or commit.`;
    }
    case "clean":
      return snap.clean ? null : "The working tree is still dirty. Stage and commit, or restore/stash the leftover edits.";
    case "commits":
      return snap.commits.length === rule.count
        ? null
        : `History has ${snap.commits.length} commit${snap.commits.length === 1 ? "" : "s"}, not ${rule.count}.`;
    case "commits_at_least":
      return snap.commits.length >= rule.count ? null : `Need at least ${rule.count} commits. You have ${snap.commits.length}.`;
    case "message":
      return snap.commits.some((c) => c.message.toLowerCase().includes(rule.text.toLowerCase()))
        ? null
        : `No commit message contains "${rule.text}". Pass it with git commit -m "...".`;
    case "log_has":
      return snap.commits.some((c) => c.message.toLowerCase().includes(rule.text.toLowerCase()))
        ? null
        : `History no longer contains "${rule.text}". Revert adds a new commit instead of erasing the old one.`;
    case "parents": {
      const head = snap.commits.find((c) => c.sha === snap.headSha);
      return head && head.parents.length === rule.count
        ? null
        : "HEAD is not a merge commit yet. After resolving, git commit records both parents.";
    }
    case "not_merging":
      return repo.merging ? "A merge is still in progress. Stage the resolution and commit it." : null;
    case "tag": {
      const tag = snap.tags.find((item) => item.name === rule.name);
      if (!tag) return `Tag ${rule.name} does not exist. git tag ${rule.name} names the current commit.`;
      return tag.sha === snap.headSha ? null : `${rule.name} does not point at HEAD.`;
    }
    case "stash_at_least":
      return repo.stash.length >= rule.count ? null : "Nothing is stashed. git stash stores tracked edits and cleans the working tree.";
    case "remote":
      return repo.remotes[rule.name] ? null : `No remote named ${rule.name}. git remote add ${rule.name} <url> creates the nickname.`;
    case "remote_matches_head": {
      const remoteSha = repo.remotes[rule.remote]?.refs[`refs/heads/${rule.branch}`];
      return remoteSha && remoteSha === snap.headSha
        ? null
        : `${rule.remote}/${rule.branch} does not match your branch yet. Push with git push -u ${rule.remote} ${rule.branch}.`;
    }
    case "tracking_matches_remote": {
      const remoteSha = repo.remotes[rule.remote]?.refs[`refs/heads/${rule.branch}`];
      const tracking = repo.refs[`refs/remotes/${rule.remote}/${rule.branch}`];
      return remoteSha && tracking === remoteSha
        ? null
        : `origin/${rule.branch} is not updated. git fetch downloads remote commits without moving your branch.`;
    }
    case "ran":
      return history.some((line) => new RegExp(rule.pattern, "i").test(line))
        ? null
        : "The expected command has not been run yet.";
    case "config_name":
      return repo.config.name.includes(rule.text) ? null : `user.name is still "${repo.config.name}". Set it with git config user.name "${rule.text}".`;
    case "file_absent":
      return rule.path in repo.files ? `${rule.path} is still in the working tree.` : null;
    case "head_absent":
      return fileVersions(repo, rule.path).head === null ? null : `${rule.path} is still in the current commit.`;
    case "head_lacks": {
      const head = fileVersions(repo, rule.path).head ?? "";
      return head.includes(rule.text) ? `${rule.path} still contains "${rule.text}". Remove the conflict markers before you commit.` : null;
    }
    case "head_lines_at_least": {
      const head = fileVersions(repo, rule.path).head;
      if (head === null) return `${rule.path} is not in the latest commit yet.`;
      const count = lineCount(head);
      return count >= rule.count ? null : `${rule.path} in HEAD has ${count} line${count === 1 ? "" : "s"}. Add lines until there are at least ${rule.count}.`;
    }
    case "work_contains":
      return (repo.files[rule.path] ?? "").includes(rule.text)
        ? null
        : `Working tree ${rule.path} does not contain "${rule.text}".`;
    case "work_lines_at_least": {
      if (!(rule.path in repo.files)) return `${rule.path} is not in the working tree.`;
      const count = lineCount(repo.files[rule.path]);
      return count >= rule.count ? null : `${rule.path} has ${count} line${count === 1 ? "" : "s"}. It needs at least ${rule.count}.`;
    }
    case "ref_contains": {
      const text = fileAtRev(repo, rule.ref, rule.path) ?? "";
      return text.includes(rule.text) ? null : `${rule.ref} does not contain "${rule.text}" in ${rule.path}. Commit that change on ${rule.ref}.`;
    }
    case "diverged":
      return refsDiverged(repo, rule.a, rule.b)
        ? null
        : `${rule.a} and ${rule.b} do not diverge. Create the second branch from the commit before the edit (git switch -c ${rule.b} HEAD~1), then commit a different change there.`;
    case "merging":
      return repo.merging ? null : "No merge is in progress. git merge the other branch and expect Git to stop on a conflict.";
    case "stash_count":
      return repo.stash.length === rule.count
        ? null
        : `The stash has ${repo.stash.length} entr${repo.stash.length === 1 ? "y" : "ies"}, not ${rule.count}.`;
    case "remote_matches_branch": {
      const local = repo.refs[`refs/heads/${rule.branch}`];
      const remoteSha = repo.remotes[rule.remote]?.refs[`refs/heads/${rule.branch}`];
      return local && remoteSha === local
        ? null
        : `${rule.remote}/${rule.branch} does not match your local ${rule.branch}. git push -u ${rule.remote} ${rule.branch}`;
    }
    case "remote_file_contains": {
      const text = remoteFile(repo, rule.remote, rule.branch, rule.path) ?? "";
      return text.includes(rule.text)
        ? null
        : `${rule.remote}/${rule.branch} does not contain "${rule.text}" in ${rule.path} yet.`;
    }
    case "no_message":
      return snap.commits.some((commit) => commit.message.toLowerCase().includes(rule.text.toLowerCase()))
        ? `"${rule.text}" is still in history. Amend, rebase, or reset so that commit is no longer on a branch.`
        : null;
    case "head_message": {
      const head = snap.commits.find((commit) => commit.sha === snap.headSha);
      return head?.message.toLowerCase().includes(rule.text.toLowerCase())
        ? null
        : `HEAD's message does not contain "${rule.text}".`;
    }
    case "hook":
      return repo.hooks[rule.name]
        ? null
        : `The ${rule.name} hook is not installed. Write it to .git/hooks/${rule.name}.`;
    case "alias":
      return repo.aliases[rule.name]
        ? null
        : `Alias ${rule.name} is not set. git config alias.${rule.name} <command>`;
    case "worktree":
      return repo.worktrees.some((tree) => tree.path === rule.path)
        ? null
        : `No linked worktree at ${rule.path}. git worktree add ${rule.path} <branch>`;
    case "submodule":
      return repo.submodules.some((item) => item.path === rule.path)
        ? null
        : `No submodule at ${rule.path}. git submodule add <url> ${rule.path}`;
    case "not_rebasing":
      return repo.rebase ? "A rebase is still in progress. Continue it or abort it." : null;
    case "remote_absent":
      return repo.remotes[rule.name] ? `Remote ${rule.name} still exists.` : null;
    case "tag_on_remote":
      return repo.remotes[rule.remote]?.refs[`refs/tags/${rule.name}`]
        ? null
        : `Tag ${rule.name} is not on ${rule.remote}. git push ${rule.remote} ${rule.name}`;
    case "tag_exists":
      return snap.tags.some((item) => item.name === rule.name) ? null : `Tag ${rule.name} does not exist.`;
    case "remote_no_branch":
      return repo.remotes[rule.remote]?.refs[`refs/heads/${rule.branch}`]
        ? `${rule.remote}/${rule.branch} still exists. git push ${rule.remote} --delete ${rule.branch}`
        : null;
    default:
      return null;
  }
}

function lineCount(text: string) {
  if (text === "") return 0;
  const parts = text.split("\n");
  if (parts[parts.length - 1] === "") parts.pop();
  return parts.length;
}
