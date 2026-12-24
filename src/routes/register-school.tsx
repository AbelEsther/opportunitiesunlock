import { createFileRoute, redirect } from "@tanstack/react-router";

/** The page moved. Emails and saved links may still open the old address. */
export const Route = createFileRoute("/register-school")({
  beforeLoad: () => {
    throw redirect({ to: "/admin-registration", replace: true });
  },
});
