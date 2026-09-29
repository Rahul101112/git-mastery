import { useEffect, useRef, useState } from "react";
import { promptLabel, type Repo } from "@/lib/git/engine";
import { cn } from "@/lib/cn";

export interface TermLine {
  id: number;
  kind: "in" | "out" | "err" | "note";
  prompt?: string;
  text: string;
}

const SUGGESTIONS = [
  "git status",
  "git add .",
  "git commit -m \"\"",
  "git log --oneline",
  "git diff",
  "git diff --staged",
  "git branch",
  "git switch -c ",
  "git merge ",
  "git restore ",
  "git reset HEAD~1",
  "git revert HEAD",
  "git stash",
  "git stash pop",
  "git tag v1.0.0",
  "git fetch origin",
  "git pull",
  "git push -u origin main",
  "git reflog",
  "git remote -v",
  "ls",
  "ll",
  "cat ",
  "touch ",
  "mkdir ",
  "date",
  "vi ",
  "grep ",
  "wc -l ",
];

export function TerminalPanel({
  repo,
  lines,
  editor,
  onRun,
  onClear,
  onEditorChange,
  onSave,
  onCloseEditor,
}: {
  repo: Repo;
  lines: TermLine[];
  editor: { path: string; value: string; dirty: boolean } | null;
  onRun: (command: string) => void;
  onClear: () => void;
  onEditorChange: (value: string) => void;
  onSave: () => void;
  onCloseEditor: () => void;
}) {
  const [tab, setTab] = useState<"term" | "edit">("term");
  const [value, setValue] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [cursor, setCursor] = useState(-1);
  const [open, setOpen] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [lines]);

  useEffect(() => {
    if (editor) setTab("edit");
  }, [editor?.path]);

  const lastLine = value.split("\n").at(-1) ?? "";
  const matches = lastLine.trim()
    ? SUGGESTIONS.filter((item) => item.startsWith(lastLine) && item !== lastLine).slice(0, 6)
    : [];

  function submit(command = value) {
    const text = command.replace(/\s+$/g, "");
    if (!text.trim()) return;
    if (text.trim() === "clear") {
      onClear();
      setValue("");
      setOpen(false);
      return;
    }
    onRun(text);
    setHistory((prev) => [...prev, text]);
    setCursor(-1);
    setValue("");
    setOpen(false);
  }

  return (
    <section className="pane bg-term text-term-ink" aria-label="Terminal">
      <header className="pane-h border-line/70">
        <div className="flex items-center gap-2">
          <button type="button" className={cn("text-sm", tab === "term" ? "text-term-ink" : "text-faint")} onClick={() => setTab("term")}>
            Terminal
          </button>
          {editor ? (
            <button type="button" className={cn("text-sm", tab === "edit" ? "text-term-ink" : "text-faint")} onClick={() => setTab("edit")}>
              {editor.path}{editor.dirty ? " •" : ""}
            </button>
          ) : null}
        </div>
        <div className="flex gap-1">
          {tab === "term" ? (
            <>
              <button type="button" className="btn btn-quiet text-term-ink" onClick={onClear}>Clear</button>
              <button type="button" className="btn btn-primary" onClick={() => submit()} disabled={!value.trim()}>Run</button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-quiet text-term-ink" onClick={onCloseEditor}>Close</button>
              <button type="button" className="btn btn-primary" onClick={onSave} disabled={!editor?.dirty}>Save</button>
            </>
          )}
        </div>
      </header>
      {tab === "edit" && editor ? (
        <textarea
          value={editor.value}
          onChange={(event) => onEditorChange(event.target.value)}
          spellCheck={false}
          aria-label={`Editor for ${editor.path}`}
          className="min-h-0 flex-1 resize-none bg-term p-3 font-mono text-sm leading-6 text-term-ink outline-none"
        />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col" onClick={() => inputRef.current?.focus()}>
          <div ref={scroller} className={cn("overflow-auto px-3 pt-3 font-mono text-sm leading-6", lines.length > 0 ? "max-h-[46%] shrink-0" : "hidden")}>
            {lines.map((line) =>
              line.kind === "in" ? (
                <p key={line.id} className="whitespace-pre-wrap break-words">
                  <span className="text-ok">{line.prompt} $ </span>
                  <span>{line.text}</span>
                </p>
              ) : (
                <pre
                  key={line.id}
                  className={cn(
                    "whitespace-pre-wrap break-words",
                    line.kind === "err" && "text-accent",
                    line.kind === "note" && "text-info",
                  )}
                >
                  {line.kind === "note" ? `why: ${line.text}` : line.text}
                </pre>
              ),
            )}
          </div>
          <div className="relative flex min-h-0 flex-1 flex-col border-t border-line/70">
            {open && matches.length > 0 ? (
              <ul className="absolute right-3 bottom-full left-3 z-10 mb-1 overflow-hidden rounded-md border border-line bg-panel text-ink">
                {matches.map((item) => (
                  <li key={item}>
                    <button
                      type="button"
                      className="block w-full px-3 py-2 text-left font-mono text-sm hover:bg-raised"
                      onClick={(event) => {
                        event.stopPropagation();
                        const linesSoFar = value.split("\n");
                        linesSoFar[linesSoFar.length - 1] = item;
                        setValue(linesSoFar.join("\n"));
                        setOpen(false);
                        inputRef.current?.focus();
                      }}
                    >
                      {item}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <label className="flex min-h-0 flex-1 flex-col px-3 py-2 font-mono text-sm">
              <span className="shrink-0 text-ok">{promptLabel(repo)} $</span>
              <textarea
                ref={inputRef}
                value={value}
                rows={6}
                onChange={(event) => {
                  setValue(event.target.value);
                  setOpen(true);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    submit();
                    return;
                  }
                  if (event.key === "ArrowUp" && !value.includes("\n") && (inputRef.current?.selectionStart ?? 0) === 0) {
                    event.preventDefault();
                    const next = cursor < 0 ? history.length - 1 : Math.max(0, cursor - 1);
                    if (history[next]) {
                      setCursor(next);
                      setValue(history[next]);
                    }
                  } else if (event.key === "ArrowDown" && !value.includes("\n")) {
                    event.preventDefault();
                    if (cursor < 0) return;
                    const next = cursor + 1;
                    if (next >= history.length) {
                      setCursor(-1);
                      setValue("");
                    } else {
                      setCursor(next);
                      setValue(history[next]);
                    }
                  } else if (event.key === "Tab" && matches[0]) {
                    event.preventDefault();
                    const linesSoFar = value.split("\n");
                    linesSoFar[linesSoFar.length - 1] = matches[0];
                    setValue(linesSoFar.join("\n"));
                  } else if (event.key === "Escape") setOpen(false);
                }}
                aria-label="Command"
                placeholder={"Write one command per line.\nEnter runs them. Shift+Enter adds a line without running.\nls, ll, cat, touch, date, vi, and git all work here."}
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                className="min-h-0 w-full flex-1 resize-none bg-transparent leading-6 text-term-ink outline-none placeholder:text-faint"
              />
            </label>
          </div>
        </div>
      )}
    </section>
  );
}
