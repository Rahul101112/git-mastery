import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Group, Panel, Separator } from "react-resizable-panels";
import { ChallengePanel } from "@/components/challenge-panel";
import { TerminalPanel, type TermLine } from "@/components/terminal-panel";
import { TopNav } from "@/components/top-nav";
import { Visualizer } from "@/components/visualizer";
import { checkRules } from "@/lib/check";
import { LESSONS, nextLesson, type Lesson } from "@/lib/curriculum";
import { gradePhase, walkScript } from "@/lib/goals";
import {
  buildSetup,
  execute,
  fileVersions,
  listPullRequests,
  promptLabel,
  resolveConflictFile,
  snapshot,
  writeWorkFile,
  type Repo,
  type SetupSpec,
} from "@/lib/git/engine";
import { nextLab, LABS } from "@/lib/lab";
import { MASTERY, nextMastery } from "@/lib/mastery";
import { isUnlocked, scoreLesson, useProgress } from "@/lib/progress";
import { cn } from "@/lib/cn";

function nextOf(item: Lesson | null, dest: "lab" | "learn" | "curriculum" | "practice") {
  return item ? { id: item.id, title: item.title, dest } : null;
}

function editorTarget(command: string) {
  const matches = [...command.matchAll(/(?:^|[\n;])\s*(?:vi|vim|nano)\s+("[^"]+"|'[^']+'|\S+)/g)];
  const raw = matches.at(-1)?.[1];
  if (!raw) return null;
  const path = raw.replace(/^['"]|['"]$/g, "").replace(/^\.\//, "");
  if (!path || path === ".git" || path.startsWith(".git/")) return null;
  return path;
}

export function Playground({
  lesson,
  setup,
  practiceTitle,
  practiceDetail,
  banner,
}: {
  lesson: Lesson | null;
  setup: SetupSpec;
  practiceTitle?: string;
  practiceDetail?: string;
  banner?: ReactNode;
}) {
  const complete = useProgress((state) => state.complete);
  const completed = useProgress((state) => state.completed);
  const [repo, setRepo] = useState<Repo>(() => buildSetup(setup));
  const [lines, setLines] = useState<TermLine[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [hints, setHints] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [failures, setFailures] = useState<string[]>([]);
  const [result, setResult] = useState<{ xp: number; already: boolean } | null>(null);
  const [editor, setEditor] = useState<{ path: string; value: string; dirty: boolean } | null>(null);
  const [fresh, setFresh] = useState<string[]>([]);
  const [tab, setTab] = useState<"task" | "terminal" | "graph">("task");
  const [palette, setPalette] = useState(false);
  const [query, setQuery] = useState("");
  const [phase, setPhase] = useState(0);
  const [phaseSetup, setPhaseSetup] = useState(setup);
  const attempts = useRef(0);
  const finished = useRef(false);
  const seen = useRef<Set<string>>(new Set());
  const lineId = useRef(1);
  const advancedGuard = useRef(0);

  const snap = useMemo(() => snapshot(repo), [repo]);
  const graded = useMemo(() => {
    if (!lesson?.goals?.length) return null;
    return gradePhase(buildSetup(phaseSetup), history, lesson.goals.slice(phase));
  }, [lesson, phaseSetup, history, phase]);
  const goalDone = lesson?.goals ? Math.min(lesson.goals.length, phase + (graded?.latched ?? 0)) : 0;

  useEffect(() => {
    if (!lesson || lesson.goals?.length || finished.current) return;
    const nextFailures = checkRules(repo, history, lesson.rules);
    setFailures(nextFailures);
    if (nextFailures.length === 0 && lesson.rules.length > 0) {
      finished.current = true;
      const xp = scoreLesson(lesson.xp, hints, revealed, Math.max(1, attempts.current));
      const gained = complete(lesson.id, xp, hints, revealed);
      setResult({ xp: gained || xp, already: gained === 0 });
    }
  }, [repo, history, hints, revealed, lesson, complete]);

  useEffect(() => {
    if (!lesson?.goals?.length || !graded?.advance) return;
    const nextPhase = phase + graded.latched;
    if (nextPhase <= phase || advancedGuard.current >= nextPhase) return;
    const goal = lesson.goals[nextPhase - 1];
    if (!goal?.advance) return;
    advancedGuard.current = nextPhase;
    setPhase(nextPhase);
    setPhaseSetup(goal.advance);
    setHistory([]);
    setRepo(buildSetup(goal.advance));
    push({
      kind: "note",
      text: goal.advanceNote ?? "Loaded a fresh repository for the next part. Earlier steps stay checked.",
    });
  }, [graded, phase, lesson]);

  useEffect(() => {
    if (!lesson?.goals?.length || finished.current || !graded || graded.advance) return;
    if (phase + graded.latched < lesson.goals.length) return;
    finished.current = true;
    const xp = scoreLesson(lesson.xp, hints, revealed, Math.max(1, attempts.current));
    const gained = complete(lesson.id, xp, hints, revealed);
    setResult({ xp: gained || xp, already: gained === 0 });
  }, [graded, phase, lesson, hints, revealed, complete]);

  useEffect(() => {
    const born = snap.commits.map((commit) => commit.sha).filter((sha) => !seen.current.has(sha));
    snap.commits.forEach((commit) => seen.current.add(commit.sha));
    if (born.length) {
      setFresh(born);
      const timer = window.setTimeout(() => setFresh([]), 700);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [snap]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPalette(true);
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s" && editor) {
        event.preventDefault();
        saveEditor();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function push(partial: Omit<TermLine, "id">) {
    const id = lineId.current++;
    setLines((prev) => [...prev, { ...partial, id }]);
  }

  function runCommand(command: string, countAttempt = true) {
    const prompt = promptLabel(repo);
    push({ kind: "in", text: command, prompt });
    const outcome = execute(repo, command);
    if (outcome.stdout) push({ kind: "out", text: outcome.stdout.replace(/\n$/, "") });
    if (outcome.stderr) push({ kind: "err", text: outcome.stderr.replace(/\n$/, "") });
    if (outcome.explanation) push({ kind: "note", text: outcome.explanation });
    setRepo(outcome.repo);
    const edited = editorTarget(command);
    if (edited) {
      const versions = fileVersions(outcome.repo, edited);
      setEditor({ path: edited, value: versions.work ?? "", dirty: false });
      setTab("terminal");
    } else if (editor && editor.path in outcome.repo.files && !editor.dirty) {
      setEditor({ path: editor.path, value: outcome.repo.files[editor.path], dirty: false });
    }
    setHistory((prev) => [...prev, command]);
    if (countAttempt && lesson && !finished.current) attempts.current += 1;
    return outcome.repo;
  }

  function runMany(commands: string[]) {
    let current = repo;
    const promptStart = promptLabel(repo);
    const collected: TermLine[] = [];
    const ran: string[] = [];
    for (const command of commands) {
      collected.push({ id: lineId.current++, kind: "in", text: command, prompt: promptStart });
      const outcome = execute(current, command);
      if (outcome.stdout) collected.push({ id: lineId.current++, kind: "out", text: outcome.stdout.replace(/\n$/, "") });
      if (outcome.stderr) collected.push({ id: lineId.current++, kind: "err", text: outcome.stderr.replace(/\n$/, "") });
      if (outcome.explanation) collected.push({ id: lineId.current++, kind: "note", text: outcome.explanation });
      current = outcome.repo;
      ran.push(command);
    }
    setLines((prev) => [...prev, ...collected]);
    setRepo(current);
    setHistory((prev) => [...prev, ...ran]);
  }

  function reset() {
    const next = buildSetup(setup);
    finished.current = false;
    attempts.current = 0;
    advancedGuard.current = 0;
    seen.current = new Set(snapshot(next).commits.map((commit) => commit.sha));
    setRepo(next);
    setLines([]);
    setHistory([]);
    setPhase(0);
    setPhaseSetup(setup);
    setFailures(lesson && !lesson.goals?.length ? checkRules(next, [], lesson.rules) : []);
    setResult(null);
    setEditor(null);
    setFresh([]);
  }

  function openFile(path: string) {
    const versions = fileVersions(repo, path);
    setEditor({ path, value: versions.work ?? "", dirty: false });
    setTab("terminal");
  }

  function saveEditor() {
    if (!editor) return;
    const written = writeWorkFile(repo, editor.path, editor.value);
    if (written.error) {
      push({ kind: "err", text: written.error });
      return;
    }
    setRepo(written.repo);
    setEditor({ ...editor, dirty: false });
    push({ kind: "note", text: `Saved ${editor.path} in the working tree. It is not staged until you git add it.` });
  }

  function runAnswer() {
    if (!lesson?.goals?.length) {
      runMany(lesson?.answer.commands ?? []);
      return;
    }
    const solved = walkScript(lesson.setup, lesson.answer.commands, lesson.goals);
    const collected: TermLine[] = [];
    for (const entry of solved.entries) {
      collected.push({ id: lineId.current++, kind: "in", text: entry.command, prompt: "learner@gitquest:~/repo" });
      if (entry.stdout) collected.push({ id: lineId.current++, kind: "out", text: entry.stdout.replace(/\n$/, "") });
      if (entry.stderr) collected.push({ id: lineId.current++, kind: "err", text: entry.stderr.replace(/\n$/, "") });
      if (entry.explanation) collected.push({ id: lineId.current++, kind: "note", text: entry.explanation });
      if (entry.note) collected.push({ id: lineId.current++, kind: "note", text: entry.note });
    }
    setLines((prev) => [...prev, ...collected]);
    advancedGuard.current = lesson.goals.length;
    setPhase(lesson.goals.length);
    setHistory([]);
    setRepo(solved.repo);
  }

  const generatedLesson = lesson?.id.startsWith("gen-") ?? false;
  const catalog = lesson?.id.startsWith("m-") ? MASTERY : lesson?.id.startsWith("lab-") ? LABS : generatedLesson ? [] : LESSONS;
  const filtered = catalog.filter((item) => item.title.toLowerCase().includes(query.toLowerCase()));
  const upcoming = generatedLesson
    ? { id: "practice", title: "Back to practice lab", dest: "practice" as const }
    : lesson
      ? lesson.id.startsWith("lab-")
        ? nextOf(nextLab(lesson.id), "lab")
        : lesson.id.startsWith("m-")
          ? nextOf(nextMastery(lesson.id), "curriculum")
          : nextOf(nextLesson(lesson.id), "learn")
      : null;
  const shownFailures = lesson?.goals?.length ? (result ? [] : graded?.failures ?? []) : failures;
  const goalStates = lesson?.goals?.map((goal, index) => ({
    label: goal.label,
    state: (index < goalDone ? "done" : index === goalDone ? "now" : "todo") as "done" | "now" | "todo",
  }));
  const originReady = Boolean(lesson?.prBranch && listPullRequests(repo).some((item) => item.branch === lesson.prBranch));

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas text-ink">
      <TopNav />
      {banner}
      <div className="flex border-b border-line px-2 py-1 lg:hidden">
        {(["task", "terminal", "graph"] as const).map((item) => (
          <button
            key={item}
            type="button"
            className={cn("min-h-11 flex-1 rounded-md text-sm capitalize", tab === item ? "bg-panel text-ink" : "text-muted")}
            onClick={() => setTab(item)}
          >
            {item === "task" ? "Challenge" : item === "graph" ? "Graph" : "Terminal"}
          </button>
        ))}
      </div>
      <div className="hidden min-h-0 flex-1 lg:block">
        <Group orientation="horizontal" className="h-full">
          <Panel id="terminal" defaultSize="32" minSize="22">
            <TerminalPanel
              repo={repo}
              lines={lines}
              editor={editor}
              onRun={(command) => runCommand(command)}
              onClear={() => setLines([])}
              onEditorChange={(value) => editor && setEditor({ ...editor, value, dirty: true })}
              onSave={saveEditor}
              onCloseEditor={() => setEditor(null)}
            />
          </Panel>
          <Separator className="w-1.5 bg-line hover:bg-accent" />
          <Panel id="challenge" defaultSize="36" minSize="24">
            <ChallengePanel
              lesson={lesson}
              practiceTitle={practiceTitle}
              practiceDetail={practiceDetail}
              failures={shownFailures}
              hintsUsed={hints}
              revealed={revealed}
              result={result}
              goals={goalStates}
              upcoming={upcoming}
              showOrigin={Boolean(lesson?.showOrigin)}
              prBranch={lesson?.prBranch}
              originReady={originReady}
              onMergeOrigin={() => lesson?.prBranch && runCommand(`gh pr merge ${lesson.prBranch}`)}
              onHint={() => setHints((count) => count + 1)}
              onReveal={() => setRevealed(true)}
              onRunAnswer={runAnswer}
              onReset={reset}
            />
          </Panel>
          <Separator className="w-1.5 bg-line hover:bg-accent" />
          <Panel id="graph" defaultSize="32" minSize="22">
            <Visualizer
              repo={repo}
              snap={snap}
              fresh={fresh}
              onOpen={openFile}
              onResolve={(path, mode) => {
                const next = resolveConflictFile(repo, path, mode);
                setRepo(next);
                push({ kind: "note", text: `Updated ${path}. Stage it with git add, then commit to finish the merge.` });
                if (editor?.path === path) setEditor({ path, value: next.files[path] ?? "", dirty: false });
              }}
            />
          </Panel>
        </Group>
      </div>
      <div className="min-h-0 flex-1 lg:hidden">
        {tab === "terminal" ? (
          <TerminalPanel
            repo={repo}
            lines={lines}
            editor={editor}
            onRun={(command) => runCommand(command)}
            onClear={() => setLines([])}
            onEditorChange={(value) => editor && setEditor({ ...editor, value, dirty: true })}
            onSave={saveEditor}
            onCloseEditor={() => setEditor(null)}
          />
        ) : null}
        {tab === "task" ? (
          <ChallengePanel
            lesson={lesson}
            practiceTitle={practiceTitle}
            practiceDetail={practiceDetail}
            failures={shownFailures}
            hintsUsed={hints}
            revealed={revealed}
            result={result}
            goals={goalStates}
            upcoming={upcoming}
            showOrigin={Boolean(lesson?.showOrigin)}
            prBranch={lesson?.prBranch}
            originReady={originReady}
            onMergeOrigin={() => lesson?.prBranch && runCommand(`gh pr merge ${lesson.prBranch}`)}
            onHint={() => setHints((count) => count + 1)}
            onReveal={() => setRevealed(true)}
            onRunAnswer={runAnswer}
            onReset={reset}
          />
        ) : null}
        {tab === "graph" ? (
          <Visualizer
            repo={repo}
            snap={snap}
            fresh={fresh}
            onOpen={openFile}
            onResolve={(path, mode) => setRepo(resolveConflictFile(repo, path, mode))}
          />
        ) : null}
      </div>
      <footer className="flex items-center gap-3 border-t border-line bg-panel px-3 py-2 text-xs text-muted">
        <span>{snap.clean ? "Working tree clean" : snap.initialized ? "Working tree has changes" : "Not a repository"}</span>
        <span className="ml-auto hidden sm:inline">Ctrl/Cmd K command palette · Ctrl/Cmd S save file</span>
      </footer>
      {palette ? (
        <div className="fixed inset-0 z-30 flex items-start justify-center bg-canvas/70 px-4 pt-24" role="dialog" aria-label="Command palette">
          <div className="w-full max-w-lg rounded-md border border-line bg-panel">
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search lessons"
              aria-label="Search lessons"
              className="w-full border-b border-line bg-transparent px-3 py-3 text-sm outline-none"
            />
            <ul className="max-h-80 overflow-auto py-1">
              {filtered.map((item) => {
                const open = item.id.startsWith("m-") || item.id.startsWith("lab-") || isUnlocked(item.id, completed);
                const label = item.title;
                return (
                  <li key={item.id}>
                    {open && item.id.startsWith("m-") ? (
                      <Link to="/curriculum/$scenarioId" params={{ scenarioId: item.id }} className="block px-3 py-2 text-sm hover:bg-raised" onClick={() => setPalette(false)}>
                        {label}
                      </Link>
                    ) : open && item.id.startsWith("lab-") ? (
                      <Link to="/lab/$challengeId" params={{ challengeId: item.id }} className="block px-3 py-2 text-sm hover:bg-raised" onClick={() => setPalette(false)}>
                        {label}
                      </Link>
                    ) : open ? (
                      <Link to="/learn/$lessonId" params={{ lessonId: item.id }} className="block px-3 py-2 text-sm hover:bg-raised" onClick={() => setPalette(false)}>
                        {label}
                      </Link>
                    ) : (
                      <p className="px-3 py-2 text-sm text-faint">{label} · locked</p>
                    )}
                  </li>
                );
              })}
            </ul>
            <button type="button" className="btn btn-quiet w-full" onClick={() => setPalette(false)}>Close</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

