import { createFileRoute, Link } from "@tanstack/react-router";

import { buttonClass } from "@/components/site/buttons";
import { PlaceholderPage } from "@/components/site/PlaceholderPage";
import { site } from "@/lib/site";

const title = "Join as a student | Opportunities Unlock JAMB Mentorship";
const description =
  "Accounts are not open yet, but you can already take the readiness test, get your study plan and practise.";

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
  return (
    <PlaceholderPage
      title="Join as a student"
      message="Accounts are not open yet, but you can already take the readiness test, get your study plan and practise."
    >
      <Link to="/get-started" className={buttonClass("cta", "mr-3 mt-8")}>
        {site.readinessLabel}
      </Link>
    </PlaceholderPage>
  );
}
