import { createFileRoute } from "@tanstack/react-router";
import { PracticeLab } from "@/components/practice-lab";

export const Route = createFileRoute("/practice/")({
  validateSearch: (search: Record<string, unknown>): { band?: string } => {
    if (typeof search.band !== "string") return {};
    return { band: search.band };
  },
  component: function PracticeIndex() {
    const { band } = Route.useSearch();
    return <PracticeLab initialBand={band} />;
  },
});
