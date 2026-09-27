import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Playground } from "@/components/playground";
import { TopNav } from "@/components/top-nav";
import { buildSetup } from "@/lib/git/engine";
import { findGeneratedTask, usePracticeLab } from "@/lib/practice/store";
import { toLesson } from "@/lib/practice/types";

export const Route = createFileRoute("/practice/$taskId")({ component: GeneratedTaskPage });

function GeneratedTaskPage() {
  const { taskId } = Route.useParams();
  const sets = usePracticeLab((state) => state.sets);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (usePracticeLab.persist.hasHydrated()) {
      setReady(true);
      return undefined;
    }
    return usePracticeLab.persist.onFinishHydration(() => setReady(true));
  }, []);

  if (!ready) {
    return <div className="h-dvh bg-canvas" />;
  }

  const task = findGeneratedTask(taskId) ?? Object.values(sets).flatMap((set) => set?.tasks ?? []).find((item) => item.id === taskId);
  if (!task) {
    return (
      <div className="min-h-dvh bg-canvas text-ink">
        <TopNav />
        <main className="mx-auto max-w-lg px-4 py-16">
          <h1 className="text-2xl font-semibold text-balance">That generated scenario is not on this device.</h1>
          <p className="mt-2 text-sm text-muted">Generated tasks stay in this browser. Create a new set from the practice lab.</p>
          <Link to="/practice" className="btn btn-primary mt-4">
            Back to the practice lab
          </Link>
        </main>
      </div>
    );
  }

  let lesson;
  try {
    buildSetup(task.setup);
    lesson = toLesson(task);
  } catch {
    lesson = null;
  }
  if (!lesson) {
    return (
      <div className="min-h-dvh bg-canvas text-ink">
        <TopNav />
        <main className="mx-auto max-w-lg px-4 py-16">
          <h1 className="text-2xl font-semibold">This scenario’s repository could not be opened.</h1>
          <Link to="/practice" className="btn btn-primary mt-4">
            Back to the practice lab
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="h-dvh">
      <Playground key={lesson.id} lesson={lesson} setup={lesson.setup} />
    </div>
  );
}
