import { useMemo, useState } from "react";
import type { Snapshot } from "@/lib/git/engine";

const LANES = ["var(--color-accent)", "var(--color-info)", "var(--color-ok)", "var(--color-special)"];

export function GitGraph({ snap, fresh }: { snap: Snapshot; fresh: string[] }) {
  const layout = useMemo(() => layoutCommits(snap), [snap]);
  const legend = useMemo(() => branchLegend(snap, layout.nodes), [snap, layout.nodes]);
  const [selected, setSelected] = useState<string | null>(null);
  const active = layout.nodes.find((node) => node.sha === (selected ?? snap.headSha)) ?? null;

  if (!snap.initialized) {
    return <Empty title="No repository yet" body="git init creates .git. The graph stays empty until the first commit." />;
  }
  if (layout.nodes.length === 0) {
    return <Empty title="No commits yet" body="History appears here after you stage files and commit. HEAD is waiting on main." />;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap gap-x-3 gap-y-1 border-b border-line px-3 py-2">
        {legend.length === 0 ? <span className="text-xs text-faint">No branch labels yet.</span> : null}
        {legend.map((item, index) => (
          <span key={`${item.name}-${index}`} className="inline-flex items-center gap-1.5 text-xs text-muted">
            <span className="inline-block size-2 rounded-full" style={{ background: item.color }} />
            {item.name}
            {item.current ? <span className="text-faint">HEAD</span> : null}
          </span>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        <svg
          width={layout.width}
          height={layout.height}
          role="img"
          aria-label="Commit graph"
          className="block"
        >
          {layout.edges.map((edge) => {
            const from = layout.nodes.find((node) => node.sha === edge.from);
            const to = layout.nodes.find((node) => node.sha === edge.to);
            if (!from || !to) return null;
            const color = LANES[(edge.primary ? from.lane : to.lane) % LANES.length];
            return (
              <path
                key={`${edge.from}-${edge.to}`}
                d={edgePath(from, to)}
                fill="none"
                stroke={color}
                strokeWidth="2"
                opacity={edge.primary ? 0.9 : 0.45}
              />
            );
          })}
          {layout.nodes.map((node) => {
            const head = node.sha === snap.headSha;
            const color = LANES[node.lane % LANES.length];
            return (
              <g key={node.sha} className={fresh.includes(node.sha) ? "rise" : undefined}>
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={head ? 9 : 6}
                  fill="none"
                  stroke={head ? "var(--color-accent)" : "transparent"}
                  strokeWidth="2"
                />
                <circle
                  cx={node.x}
                  cy={node.y}
                  r="5"
                  fill={color}
                  role="button"
                  tabIndex={0}
                  aria-label={`${node.short} ${node.message}`}
                  onClick={() => setSelected(node.sha)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") setSelected(node.sha);
                  }}
                />
                <text x={layout.labelX} y={node.y - 6} fill="var(--color-ink)" fontSize="12" fontFamily="var(--font-mono)">
                  {node.short}
                  {node.refs.length ? `  ${clip(node.refs.join(" "), 32)}` : ""}
                </text>
                <text x={layout.labelX} y={node.y + 12} fill="var(--color-muted)" fontSize="12" fontFamily="var(--font-sans)">
                  {clip(node.message, 48)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      {active ? (
        <div className="border-t border-line px-3 py-2 text-xs leading-5 text-muted">
          <span className="font-mono text-ink">{active.short}</span> {active.message}
          <span className="mx-1 text-faint">·</span>
          {active.parents.length === 0 ? "root commit" : `${active.parents.length} parent${active.parents.length === 1 ? "" : "s"}`}
          {active.sha === snap.headSha ? <span className="ml-2 text-accent">HEAD</span> : null}
        </div>
      ) : null}
    </div>
  );
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-1 flex-col justify-center px-4 py-8">
      <p className="text-sm font-medium text-ink">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-muted">{body}</p>
    </div>
  );
}

function clip(text: string, max: number) {
  const line = text.split("\n")[0] ?? text;
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}

function edgePath(from: { x: number; y: number }, to: { x: number; y: number }) {
  if (Math.abs(from.x - to.x) < 1) return `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
  const mid = (from.y + to.y) / 2;
  return `M ${from.x} ${from.y} C ${from.x} ${mid}, ${to.x} ${mid}, ${to.x} ${to.y}`;
}

function layoutCommits(snap: Snapshot) {
  const commits = snap.commits;
  if (commits.length === 0) {
    return { nodes: [] as LayoutNode[], edges: [] as { from: string; to: string; primary: boolean }[], width: 280, height: 120, labelX: 48 };
  }
  const by = new Map(commits.map((commit) => [commit.sha, commit]));
  const depth = new Map<string, number>();
  const measure = (sha: string): number => {
    if (depth.has(sha)) return depth.get(sha) ?? 0;
    const commit = by.get(sha);
    const parents = commit?.parents.filter((parent) => by.has(parent)) ?? [];
    if (!commit || parents.length === 0) {
      depth.set(sha, 0);
      return 0;
    }
    const value = 1 + Math.max(...parents.map(measure));
    depth.set(sha, value);
    return value;
  };
  commits.forEach((commit) => measure(commit.sha));
  const lane = new Map<string, number>();
  let nextLane = 0;
  const tips = [...snap.branches].sort((a, b) => {
    if (a.current !== b.current) return a.current ? -1 : 1;
    if (a.remote !== b.remote) return a.remote ? 1 : -1;
    if (a.name === "main" || a.name === "origin/main") return -1;
    if (b.name === "main" || b.name === "origin/main") return 1;
    return a.name.localeCompare(b.name);
  });
  const walk = (sha: string, preferred: number) => {
    let current: string | undefined = sha;
    let laneNo = preferred;
    const seen = new Set<string>();
    while (current && by.has(current) && !seen.has(current)) {
      seen.add(current);
      if (!lane.has(current)) lane.set(current, laneNo);
      else laneNo = lane.get(current) ?? laneNo;
      current = by.get(current)?.parents.find((parent) => by.has(parent));
    }
  };
  for (const tip of tips) walk(tip.sha, lane.get(tip.sha) ?? nextLane++);
  for (const commit of commits) if (!lane.has(commit.sha)) lane.set(commit.sha, nextLane++);
  const ordered = [...commits].sort((a, b) => {
    const gap = (depth.get(b.sha) ?? 0) - (depth.get(a.sha) ?? 0);
    if (gap !== 0) return gap;
    return b.time - a.time;
  });
  const rowOf = new Map(ordered.map((commit, index) => [commit.sha, index]));
  const maxLane = Math.max(...lane.values(), 0);
  const row = 58;
  const col = 28;
  const labelX = 36 + (maxLane + 1) * col;
  const nodes: LayoutNode[] = ordered.map((commit) => ({
    ...commit,
    lane: lane.get(commit.sha) ?? 0,
    x: 22 + (lane.get(commit.sha) ?? 0) * col,
    y: 28 + (rowOf.get(commit.sha) ?? 0) * row,
  }));
  const edges = commits.flatMap((commit) =>
    commit.parents.filter((parent) => by.has(parent)).map((parent, index) => ({ from: commit.sha, to: parent, primary: index === 0 })),
  );
  return { nodes, edges, width: labelX + 360, height: 36 + Math.max(ordered.length, 1) * row, labelX };
}

function branchLegend(snap: Snapshot, nodes: LayoutNode[]) {
  const laneOf = new Map(nodes.map((node) => [node.sha, node.lane]));
  return snap.branches.slice(0, 8).map((branch) => ({
    name: branch.remote ? branch.name : branch.name,
    current: branch.current,
    color: LANES[(laneOf.get(branch.sha) ?? 0) % LANES.length],
  }));
}

type LayoutNode = Snapshot["commits"][number] & { lane: number; x: number; y: number };
