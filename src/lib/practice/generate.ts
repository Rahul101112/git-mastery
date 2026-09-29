import { createServerFn } from "@tanstack/react-start";
import type { GenerateRequest, GenerateResult } from "@/lib/practice/types";

export const generatePracticeTasks = createServerFn({ method: "POST" })
  .validator((data: GenerateRequest) => data)
  .handler(async ({ data }): Promise<GenerateResult> => {
    try {
      const { runGeneration } = await import("./grok.server");
      return await runGeneration(data);
    } catch (error) {
      console.error("practice generation threw", error);
      return {
        ok: false,
        error: "Generation stopped before a scenario could be checked. Try fewer tasks, or a topic this level can finish with ordinary Git commands.",
      };
    }
  });
