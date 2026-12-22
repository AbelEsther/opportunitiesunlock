import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";

import { AccountTypes } from "@/components/account/AccountTypes";
import { MentorHome } from "@/components/account/MentorHome";
import { StudentDetails } from "@/components/account/StudentDetails";
import { LiveNotices } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { supabase } from "@/integrations/supabase/client";
import { useAccount, type Account } from "@/lib/account/use-account";
import { site } from "@/lib/site";
import { setLesson, useStudy } from "@/lib/study/store";

const title = `Your account | ${site.name}`;
const description =
  "Create or log in to a student, mentor or school account, and see what each one includes.";

export const Route = createFileRoute("/account")({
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
  component: AccountPage,
});

function AccountPage() {
  const account = useAccount();
  const title =
    account.status === "student"
      ? `Hello, ${account.student.preferred_name}`
      : account.status === "mentor"
        ? `Hello, ${account.mentor.full_name}`
        : account.status === "new"
          ? "Finish your account"
          : "Your account";
  return (
    <StudyPage
      title={title}
      intro={
        account.status === "signed-out"
          ? "Choose the account that fits you. Create one, or log in if you have one already."
          : undefined
      }
    >
      <LiveNotices />
      {"admin" in account && account.admin ? (
        <Link to="/admin" className={buttonClass("cta", "mb-10")}>
          Open the admin pages
        </Link>
      ) : null}
      <Body account={account} />
      {"email" in account ? <LogOut email={account.email} /> : null}
    </StudyPage>
  );
}

function Body({ account }: { account: Account }) {
  const study = useStudy();
  switch (account.status) {
    case "loading":
      return <Loading />;
    case "signed-out":
      return <AccountTypes />;
    case "unreachable":
      return (
        <div>
          <p className="text-lg">We could not load your account. Check your connection.</p>
          <button type="button" className={buttonClass("cta", "mt-6")} onClick={account.retry}>
            Try again
          </button>
        </div>
      );
    case "new":
      return study ? (
        <>
          <p className="mb-8 max-w-xl text-lg">
            Are you applying to be a mentor?{" "}
            <Link
              to="/become-a-mentor"
              className="font-semibold text-primary underline underline-offset-4"
            >
              Go to the mentor application
            </Link>
            . Asking for your school?{" "}
            <Link
              to="/for-schools"
              className="font-semibold text-primary underline underline-offset-4"
            >
              Go to {site.schoolsLabel}
            </Link>
            .
          </p>
          <StudentDetails chosen={study.setup?.subjects ?? []} />
        </>
      ) : (
        <Loading />
      );
    case "mentor":
      return account.suspended ? (
        <p className="text-lg">
          Your account is paused. Contact us if you think this is a mistake.
        </p>
      ) : (
        <MentorHome mentor={account.mentor} />
      );
    case "student": {
      const { student } = account;
      const rows = [
        ["Name", student.full_name],
        ["Subjects", student.subjects.join(", ")],
        ["Exam year", String(student.exam_year)],
        ["State", student.state],
        ["Mentor", student.mentor_id ? "You have a mentor" : "Not chosen yet"],
      ] as const;
      return (
        <div className="max-w-2xl">
          {student.consent_status === "pending" ? (
            <p className="mb-8 rounded-2xl border-2 border-foreground px-5 py-4 text-lg">
              We still need your parent or guardian’s consent. Until then, you can use practice and
              your study plan, but not the Study Tutor or a mentor.
            </p>
          ) : null}
          <dl className="divide-y border-y text-lg">
            {rows.map(([label, value]) => (
              <div key={label} className="grid gap-1 py-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
                <dt className="font-semibold">{label}</dt>
                <dd className="break-words">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/study-plan" className={buttonClass("cta")}>
              Open my study plan
            </Link>
            <Link to="/study-tutor" className={buttonClass("outline")}>
              Open the {site.tutorLabel}
            </Link>
            <Link to="/live-classes" className={buttonClass("outline")}>
              See {site.classesLabel.toLowerCase()}
            </Link>
          </div>
        </div>
      );
    }
  }
}

function LogOut({ email }: { email: string }) {
  const navigate = useNavigate();
  return (
    <div className="mt-12 border-t pt-6">
      <p className="break-words text-muted-foreground">Logged in as {email}</p>
      <button
        type="button"
        className={buttonClass("outline", "mt-3")}
        onClick={() => {
          // The open lesson may hold the student's own notes, so it does not stay behind.
          setLesson(null);
          void supabase.auth.signOut({ scope: "local" }).then(() => navigate({ to: "/login" }));
        }}
      >
        Log out
      </button>
    </div>
  );
}
