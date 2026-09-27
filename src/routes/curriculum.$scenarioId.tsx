import { Link, createFileRoute } from "@tanstack/react-router";
import { Playground } from "@/components/playground";
import { TopNav } from "@/components/top-nav";
import { masteryById } from "@/lib/mastery";

export const Route = createFileRoute("/curriculum/$scenarioId")({ component: ScenarioRoute });

function ScenarioRoute() {
  const { scenarioId } = Route.useParams();
  const scenario = masteryById(scenarioId);

  if (!scenario) {
    return (
      <div className="min-h-dvh bg-canvas text-ink">
        <TopNav />
        <main className="mx-auto max-w-lg px-4 py-16">
          <h1 className="text-2xl font-semibold">That scenario does not exist.</h1>
          <Link to="/curriculum" className="btn btn-primary mt-4">Back to the curriculum</Link>
        </main>
      </div>
    );
  }

  return (
    <div className="h-dvh">
      <Playground key={scenario.id} lesson={scenario} setup={scenario.setup} />
    </div>
  );
}
