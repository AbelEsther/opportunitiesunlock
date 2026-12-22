import { createFileRoute } from "@tanstack/react-router";

import { PlaceholderPage } from "@/components/site/PlaceholderPage";

const title = "Terms | Opportunities Unlock JAMB Mentorship";
const description = "Our terms of use are being written and will be published here before student sign-up opens.";

export const Route = createFileRoute("/terms")({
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
  component: TermsPage,
});

function TermsPage() {
  return <PlaceholderPage title="Terms" message="Our terms of use are being written and will be published here before student sign-up opens." />;
}
