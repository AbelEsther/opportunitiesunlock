import { createFileRoute } from "@tanstack/react-router";

import { PlaceholderPage } from "@/components/site/PlaceholderPage";

const title = "Privacy | Opportunities Unlock JAMB Mentorship";
const description = "Our privacy policy is being written and will be published here before student sign-up opens.";

export const Route = createFileRoute("/privacy")({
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
  component: PrivacyPage,
});

function PrivacyPage() {
  return <PlaceholderPage title="Privacy" message="Our privacy policy is being written and will be published here before student sign-up opens." />;
}
