import { createFileRoute } from "@tanstack/react-router";

import { PlaceholderPage } from "@/components/site/PlaceholderPage";

const title = "Become a mentor | Opportunities Unlock JAMB Mentorship";
const description =
  "Mentor applications are not open yet. They are the next part of the site to be built.";

export const Route = createFileRoute("/become-a-mentor")({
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
  component: MentorPage,
});

function MentorPage() {
  return (
    <PlaceholderPage
      title="Become a mentor"
      message="Mentor applications are not open yet. They are the next part of the site to be built."
    />
  );
}
