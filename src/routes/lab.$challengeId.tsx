import { Link, createFileRoute } from "@tanstack/react-router";
import { Playground } from "@/components/playground";
import { TopNav } from "@/components/top-nav";
import { labById } from "@/lib/lab";

export const Route = createFileRoute("/lab/$challengeId")({ component: LabRoute });

function LabRoute() {
  const { challengeId } = Route.useParams();
  const lab = labById(challengeId);

  if (!lab) {
    return (
      <div className="min-h-dvh bg-canvas text-ink">
        <TopNav />
        <main className="mx-auto max-w-lg px-4 py-16">
          <h1 className="text-2xl font-semibold">That challenge does not exist.</h1>
          <Link to="/lab" className="btn btn-primary mt-4">Back to the challenges</Link>
        </main>
      </div>
    );
  }

  return (
    <div className="h-dvh">
      <Playground key={lab.id} lesson={lab} setup={lab.setup} />
    </div>
  );
}
