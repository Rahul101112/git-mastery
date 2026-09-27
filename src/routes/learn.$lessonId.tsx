import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Playground } from "@/components/playground";
import { TopNav } from "@/components/top-nav";
import { lessonById } from "@/lib/curriculum";
import { isUnlocked, useProgress } from "@/lib/progress";

export const Route = createFileRoute("/learn/$lessonId")({ component: LessonRoute });

function LessonRoute() {
  const { lessonId } = Route.useParams();
  const lesson = lessonById(lessonId);
  const completed = useProgress((state) => state.completed);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  if (!lesson) {
    return (
      <div className="min-h-dvh bg-canvas text-ink">
        <TopNav />
        <main className="mx-auto max-w-lg px-4 py-16">
          <h1 className="text-2xl font-semibold">That lesson does not exist.</h1>
          <Link to="/learn" className="btn btn-primary mt-4">Back to the path</Link>
        </main>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="flex h-dvh flex-col bg-canvas">
        <TopNav />
        <p className="px-4 py-6 text-sm text-muted">Opening the repository…</p>
      </div>
    );
  }

  if (!isUnlocked(lesson.id, completed)) {
    return (
      <div className="min-h-dvh bg-canvas text-ink">
        <TopNav />
        <main className="mx-auto max-w-lg px-4 py-16">
          <h1 className="text-2xl font-semibold text-balance">Finish the previous lesson first.</h1>
          <p className="mt-2 text-sm text-muted">The path stays in order so each repository state has a reason.</p>
          <Link to="/learn" className="btn btn-primary mt-4">See the path</Link>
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
