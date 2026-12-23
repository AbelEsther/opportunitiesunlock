import { createFileRoute, redirect } from "@tanstack/react-router";

/** The old address, for anyone who saved it. */
export const Route = createFileRoute("/quizzes/quick")({
  beforeLoad: () => {
    throw redirect({ to: "/game-room", replace: true });
  },
});
