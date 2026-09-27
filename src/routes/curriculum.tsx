import { Outlet, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/curriculum")({ component: CurriculumLayout });

function CurriculumLayout() {
  return <Outlet />;
}
