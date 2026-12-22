import { createFileRoute } from "@tanstack/react-router";

import { PlaceholderPage } from "@/components/site/PlaceholderPage";

const title = "Join as a student | Opportunities Unlock JAMB Mentorship";
const description = "Student sign-up is not open yet. It is the next part of the site to be built.";

export const Route = createFileRoute("/join")({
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
  component: JoinPage,
});

function JoinPage() {
  return <PlaceholderPage title="Join as a student" message="Student sign-up is not open yet. It is the next part of the site to be built." />;
}
