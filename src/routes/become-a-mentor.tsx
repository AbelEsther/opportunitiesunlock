import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";

import { MentorStart } from "@/components/account/MentorStart";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { useAccount } from "@/lib/account/use-account";
import { site } from "@/lib/site";

const title = `Apply to be a mentor | ${site.name}`;
const description = "Help a student in Nigeria prepare for JAMB. Apply to be a mentor.";

export const Route = createFileRoute("/become-a-mentor")({
  validateSearch: z.object({ with: z.enum(["school", "us"]).optional().catch(undefined) }),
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
    <StudyPage
      title={site.mentorLabel}
      intro="Look at a student’s progress each week, tell them what to work on next, and keep them going. We review every application before linking anyone with a student."
    >
      <Body />
    </StudyPage>
  );
}

function Body() {
  const account = useAccount();
  const { with: school } = Route.useSearch();
  switch (account.status) {
    case "loading":
      return <Loading />;
    case "unreachable":
      return (
        <div>
          <p className="text-lg">We could not load your account. Check your connection.</p>
          <button type="button" className={buttonClass("cta", "mt-6")} onClick={account.retry}>
            Try again
          </button>
        </div>
      );
    case "signed-out":
      return (
        <div>
          <p className="max-w-2xl text-lg">
            You need an account first, so that we can tell you the result. It takes a minute.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/join" search={{ as: "mentor" }} className={buttonClass("cta")}>
              Create an account
            </Link>
            <Link to="/login" search={{ as: "mentor" }} className={buttonClass("outline")}>
              {site.loginLabel}
            </Link>
          </div>
        </div>
      );
    case "student":
      return (
        <p className="max-w-2xl text-lg">
          You are logged in as a student. To apply as a mentor, log out and create an account with a
          different email.
        </p>
      );
    case "mentor":
      return (
        <div>
          <p className="text-lg">We have your application.</p>
          <Link to="/account" className={buttonClass("cta", "mt-6")}>
            See your account
          </Link>
        </div>
      );
    case "school":
      return (
        <p className="max-w-2xl text-lg">
          You are logged in as a school. To apply as a mentor, log out and create an account with a
          different email.
        </p>
      );
    case "new":
      return account.admin ? (
        <p className="max-w-2xl text-lg">
          You are logged in as an administrator. To apply as a mentor, use a different email.
        </p>
      ) : (
        <MentorStart
          id={account.email}
          startWith={school === undefined ? null : school === "school"}
        />
      );
  }
}
