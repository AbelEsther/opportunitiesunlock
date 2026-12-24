import { createFileRoute, redirect } from "@tanstack/react-router";

/** The old address. The checker is now on the page with the key dates, as the owner asked. */
export const Route = createFileRoute("/course-checker")({
  beforeLoad: () => {
    throw redirect({ to: "/key-dates", hash: "checker", replace: true });
  },
});
