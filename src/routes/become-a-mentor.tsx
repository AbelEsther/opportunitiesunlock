import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";

import { ApplicationReceived, MentorApplication } from "@/components/account/MentorApplication";
import { MentorStart } from "@/components/account/MentorStart";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { useAccount, type Account } from "@/lib/account/use-account";
import { site } from "@/lib/site";

const heading = `Become an ${site.name} Mentor`;
const title = `${heading} | ${site.name}`;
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
      title={heading}
      intro={`Help a student prepare for JAMB, build confidence and take their next step towards university. Applications are reviewed by ${site.owner} before mentors can connect with students.`}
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
            You need an account to apply, so that we can show you the result. If you already have an{" "}
            {site.name} account, use that one.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/login" search={{ apply: true }} className={buttonClass("cta")}>
              I already have an account
            </Link>
            <Link to="/join" search={{ as: "mentor" }} className={buttonClass("outline")}>
              I am new here
            </Link>
          </div>
        </div>
      );
    case "student":
      return <FromStudent account={account} />;
    case "mentor":
      return (
        <div>
          {account.mentor.status === "pending" ? (
            <ApplicationReceived />
          ) : (
            <p className="text-lg">You already have a mentor account.</p>
          )}
          <Link to="/dashboard" className={buttonClass("cta", "mt-6")}>
            Open my dashboard
          </Link>
        </div>
      );
    case "school":
      return (
        <p className="max-w-2xl text-lg">
          You are logged in with your school’s account, which stays with the school. If you want to
          mentor too, contact us and we will help.
        </p>
      );
    case "new":
      return account.admin ? (
        <p className="max-w-2xl text-lg">
          You are logged in as an administrator, so you do not need to apply.
        </p>
      ) : (
        <MentorStart
          id={account.email}
          email={account.email}
          startWith={school === undefined ? null : school === "school"}
        />
      );
  }
}

/** Someone can apply with the student account they have. It changes only if we approve them. */
function FromStudent({ account }: { account: Extract<Account, { status: "student" }> }) {
  const { student, applied, email, suspended } = account;
  if (suspended) return <p className="text-lg">Your account is paused, so you cannot apply.</p>;
  if (applied?.status === "pending") return <ApplicationReceived student />;
  if (applied)
    return (
      <div className="max-w-2xl text-lg">
        <h2 className="text-2xl font-bold">We cannot accept your application this time</h2>
        {applied.review_note ? <p className="mt-3">{applied.review_note}</p> : null}
        <p className="mt-3">
          Thank you for taking the time to apply. Your student account has not changed.
        </p>
      </div>
    );
  if (!student.is_adult)
    return (
      <p className="max-w-2xl text-lg">
        Mentors must be at least 18. Your account says that you are under 18, so you cannot apply
        yet.
      </p>
    );
  return (
    <>
      <p className="mb-10 max-w-2xl rounded-2xl border-2 border-foreground px-5 py-4 text-lg">
        You can apply with this account. It stays a student account while you wait. If we approve
        you, it becomes a mentor account, and your study plan, scores and quiz results are deleted.
      </p>
      <MentorApplication id={email} email={email} name={student.full_name} student />
    </>
  );
}
