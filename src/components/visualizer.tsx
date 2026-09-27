import { useMemo, useState } from "react";
import { ChevronRight, File, Folder } from "lucide-react";
import type { FileVisual, Repo, Snapshot } from "@/lib/git/engine";
import { GitGraph } from "@/components/git-graph";
import { cn } from "@/lib/cn";

const STATUS_LABEL: Record<FileVisual, string> = {
  clean: "clean",
  untracked: "untracked",
  modified: "modified",
  staged: "staged",
  deleted: "deleted",
  conflict: "conflict",
  ignored: "ignored",
};

const STATUS_CLASS: Record<FileVisual, string> = {
  clean: "text-faint",
  untracked: "text-warn",
  modified: "text-info",
  staged: "text-ok",
  deleted: "text-accent",
  conflict: "text-accent",
  ignored: "text-faint",
};

export function Visualizer({
  repo,
  snap,
  fresh,
  onOpen,
  onResolve,
}: {
  repo: Repo;
  snap: Snapshot;
  fresh: string[];
  onOpen: (path: string) => void;
  onResolve: (path: string, mode: "ours" | "theirs" | "both") => void;
}) {
  const head = snap.headSha ? snap.headSha.slice(0, 7) : "none";
  return (
    <section className="pane" aria-label="Repository visualization">
      <header className="pane-h">
        <div>
          <p className="text-xs font-medium tracking-wide text-faint uppercase">Repository</p>
          <p className="text-sm text-ink">
            {snap.detached ? "Detached HEAD" : snap.branch ? snap.branch : "No branch"}
            <span className="ml-2 font-mono text-xs text-muted">HEAD {head}</span>
          </p>
        </div>
        <p className="max-w-40 text-right text-xs text-muted">HEAD is where you are checked out.</p>
      </header>
      <div className="grid grid-cols-4 gap-px border-b border-line bg-line text-center">
        <Stat label="Commits" value={String(snap.commits.length)} />
        <Stat label="Staged" value={String(snap.pipeline.staged.length)} />
        <Stat label="Dirty" value={String(snap.pipeline.working.length)} />
        <Stat label="Stashes" value={String(repo.stash.length)} />
      </div>
      {snap.conflicted.length > 0 ? (
        <div className="border-b border-line bg-raised px-3 py-3">
          <p className="text-sm font-medium text-accent">Merge conflict in {snap.conflicted.join(", ")}</p>
          <p className="mt-1 text-xs text-muted">Keep the lines you want, then stage the file and commit. Or pick a side:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {snap.conflicted.map((path) => (
              <div key={path} className="flex flex-wrap gap-1">
                <button type="button" className="btn btn-ghost" onClick={() => onResolve(path, "ours")}>Keep current</button>
                <button type="button" className="btn btn-ghost" onClick={() => onResolve(path, "theirs")}>Keep incoming</button>
                <button type="button" className="btn btn-ghost" onClick={() => onResolve(path, "both")}>Keep both</button>
              </div>
            ))}
          </div>
        </div>
      ) : null}
      <GitGraph snap={snap} fresh={fresh} />
      <Pipeline snap={snap} />
      <FileTree snap={snap} onOpen={onOpen} />
      {snap.remotes.length > 0 ? <Remotes snap={snap} repo={repo} /> : null}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-panel px-2 py-2">
      <div className="text-sm font-medium tabular-nums text-ink">{value}</div>
      <div className="text-xs text-faint">{label}</div>
    </div>
  );
}

function Pipeline({ snap }: { snap: Snapshot }) {
  return (
    <div className="grid grid-cols-3 gap-2 border-t border-line p-3">
      <Column title="Working tree" hint="Your files" items={snap.pipeline.working} empty="Clean" />
      <Column title="Staging" hint="Next commit" items={snap.pipeline.staged} empty="Nothing staged" />
      <Column title="Latest commit" hint="Already saved" items={snap.pipeline.committed} empty="No commit" />
    </div>
  );
}

function Column({
  title,
  hint,
  items,
  empty,
}: {
  title: string;
  hint: string;
  items: { path: string; label: string }[];
  empty: string;
}) {
  return (
    <div className="min-w-0 rounded-md border border-line bg-raised p-2">
      <p className="text-xs font-medium text-ink">{title}</p>
      <p className="text-xs text-faint">{hint}</p>
      <ul className="mt-2 space-y-1">
        {items.length === 0 ? <li className="text-xs text-faint">{empty}</li> : null}
        {items.slice(0, 5).map((item) => (
          <li key={`${item.path}-${item.label}`} className="truncate font-mono text-xs text-muted">
            {item.path}
            <span className="ml-1 text-faint">{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FileTree({ snap, onOpen }: { snap: Snapshot; onOpen: (path: string) => void }) {
  const tree = useMemo(() => buildTree(snap.files), [snap.files]);
  return (
    <div className="max-h-48 overflow-auto border-t border-line">
      <p className="px-3 pt-2 text-xs font-medium tracking-wide text-faint uppercase">Explorer</p>
      <div className="px-1 pb-2">
        <TreeNodes nodes={tree} depth={0} onOpen={onOpen} />
      </div>
    </div>
  );
}

type Node = { name: string; path: string; status?: FileVisual; children?: Node[] };

function TreeNodes({ nodes, depth, onOpen }: { nodes: Node[]; depth: number; onOpen: (path: string) => void }) {
  return (
    <ul>
      {nodes.map((node) => (
        <li key={node.path || node.name}>
          {node.children ? (
            <div className="flex items-center gap-1 py-1 pr-2 text-sm text-muted" style={{ paddingLeft: 8 + depth * 12 }}>
              <ChevronRight className="size-3" />
              <Folder className="size-3.5" />
              <span>{node.name}</span>
            </div>
          ) : (
            <button
              type="button"
              className="flex w-full items-center gap-1 rounded-md py-1 pr-2 text-left text-sm hover:bg-raised"
              style={{ paddingLeft: 8 + depth * 12 }}
              onClick={() => onOpen(node.path)}
            >
              <File className="size-3.5 text-faint" />
              <span className="truncate">{node.name}</span>
              {node.status ? (
                <span className={cn("ml-auto font-mono text-xs", STATUS_CLASS[node.status])}>{STATUS_LABEL[node.status]}</span>
              ) : null}
            </button>
          )}
          {node.children ? <TreeNodes nodes={node.children} depth={depth + 1} onOpen={onOpen} /> : null}
        </li>
      ))}
    </ul>
  );
}

function buildTree(files: { path: string; status: FileVisual }[]): Node[] {
  const root: Node[] = [];
  for (const file of files) {
    const parts = file.path.split("/");
    let level = root;
    let walked = "";
    parts.forEach((part, index) => {
      walked = walked ? `${walked}/${part}` : part;
      const last = index === parts.length - 1;
      let existing = level.find((node) => node.name === part);
      if (!existing) {
        existing = last ? { name: part, path: file.path, status: file.status } : { name: part, path: walked, children: [] };
        level.push(existing);
      } else if (last) {
        existing.status = file.status;
        existing.path = file.path;
      }
      if (!last) {
        existing.children ??= [];
        level = existing.children;
      }
    });
  }
  const sortNodes = (nodes: Node[]) => {
    nodes.sort((a, b) => Number(Boolean(b.children)) - Number(Boolean(a.children)) || a.name.localeCompare(b.name));
    nodes.forEach((node) => node.children && sortNodes(node.children));
  };
  sortNodes(root);
  return root;
}

function Remotes({ snap, repo }: { snap: Snapshot; repo: Repo }) {
  return (
    <div className="border-t border-line px-3 py-2">
      <p className="text-xs font-medium tracking-wide text-faint uppercase">Remotes</p>
      {snap.remotes.map((remote) => (
        <div key={remote.name} className="mt-1 text-xs text-muted">
          <span className="text-ink">{remote.name}</span>
          <span className="ml-2 font-mono">{remote.url}</span>
          <div className="mt-1 flex flex-wrap gap-2">
            {remote.branches.map((branch) => {
              const local = repo.refs[`refs/heads/${branch.name}`];
              const relation = !local ? "remote only" : local === branch.sha ? "in sync" : "differs";
              return (
                <span key={branch.name} className="rounded-md border border-line px-1.5 py-0.5 font-mono">
                  {branch.name} {branch.sha.slice(0, 7)} · {relation}
                </span>
              );
            })}
            {remote.branches.length === 0 ? <span>No branches published yet.</span> : null}
          </div>
        </div>
      ))}
    </div>
  );
}
