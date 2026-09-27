import { createServerFn } from "@tanstack/react-start";
import type { GenerateRequest, GenerateResult } from "@/lib/practice/types";

export const generatePracticeTasks = createServerFn({ method: "POST" })
  .validator((data: GenerateRequest) => data)
  .handler(async ({ data }): Promise<GenerateResult> => {
    const { runGeneration } = await import("./grok.server");
    return runGeneration(data);
  });
