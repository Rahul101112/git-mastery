import { Outlet, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/practice")({
  component: function PracticeLayout() {
    return <Outlet />;
  },
});
