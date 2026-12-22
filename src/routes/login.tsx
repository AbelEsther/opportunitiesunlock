import { createFileRoute } from "@tanstack/react-router";

import { PlaceholderPage } from "@/components/site/PlaceholderPage";

const title = "Log in | Opportunities Unlock JAMB Mentorship";
const description =
  "Logging in is not available yet. Accounts are the next part of the site to be built.";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  return (
    <PlaceholderPage
      title="Log in"
      message="Logging in is not available yet. Accounts are the next part of the site to be built."
    />
  );
}
