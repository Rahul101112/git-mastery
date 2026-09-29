import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Playground } from "@/components/playground";
import { RepoConnect } from "@/components/repo-connect";
import { TopNav } from "@/components/top-nav";
import { SCENARIOS } from "@/lib/curriculum";
import type { ImportedRepo } from "@/lib/github-import";
import type { SetupSpec } from "@/lib/git/engine";

export const Route = createFileRoute("/practice/sandbox")({ component: SandboxPage });

type Source =
  | { kind: "scenario"; id: string }
  | { kind: "connect" }
  | { kind: "mine"; repo: ImportedRepo };

function SandboxPage() {
  const [source, setSource] = useState<Source>({ kind: "scenario", id: SCENARIOS[0].id });
  if (source.kind === "connect") {
    return (
      <div className="min-h-dvh bg-canvas text-ink">
        <TopNav />
        <RepoConnect onCancel={() => setSource({ kind: "scenario", id: SCENARIOS[0].id })} onLoaded={(repo) => setSource({ kind: "mine", repo })} />
      </div>
    );
  }
  const mine = source.kind === "mine" ? source.repo : null;
  const scenario = SCENARIOS.find((item) => source.kind === "scenario" && item.id === source.id) ?? SCENARIOS[0];
  const setup: SetupSpec = mine?.setup ?? scenario.setup;
  const title = mine?.title ?? scenario.title;
  const detail = mine?.detail ?? scenario.detail;
  const key = mine ? mine.id : scenario.id;
  return (
    <div className="h-dvh">
      <Playground
        key={key}
        lesson={null}
        setup={setup}
        practiceTitle={title}
        practiceDetail={detail}
        banner={
          <div className="flex gap-2 overflow-auto border-b border-line bg-panel px-3 py-2">
            <button type="button" className={mine ? "btn btn-primary shrink-0" : "btn btn-ghost shrink-0"} onClick={() => setSource({ kind: "connect" })}>
              My repository
            </button>
            {SCENARIOS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={!mine && item.id === scenario.id ? "btn btn-primary shrink-0" : "btn btn-ghost shrink-0"}
                onClick={() => setSource({ kind: "scenario", id: item.id })}
              >
                {item.title}
              </button>
            ))}
          </div>
        }
      />
    </div>
  );
}
