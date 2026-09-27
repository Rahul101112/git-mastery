import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Playground } from "@/components/playground";
import { SCENARIOS } from "@/lib/curriculum";

export const Route = createFileRoute("/practice/sandbox")({ component: SandboxPage });

function SandboxPage() {
  const [id, setId] = useState(SCENARIOS[0].id);
  const scenario = SCENARIOS.find((item) => item.id === id) ?? SCENARIOS[0];
  return (
    <div className="h-dvh">
      <Playground
        key={scenario.id}
        lesson={null}
        setup={scenario.setup}
        practiceTitle={scenario.title}
        practiceDetail={scenario.detail}
        banner={
          <div className="flex gap-2 overflow-auto border-b border-line bg-panel px-3 py-2">
            {SCENARIOS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={item.id === scenario.id ? "btn btn-primary shrink-0" : "btn btn-ghost shrink-0"}
                onClick={() => setId(item.id)}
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
