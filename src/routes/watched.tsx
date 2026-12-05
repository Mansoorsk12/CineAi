import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/watched")({
  beforeLoad: () => {
    throw redirect({ to: "/watchlist", search: { tab: "watched" }, replace: true });
  },
});
