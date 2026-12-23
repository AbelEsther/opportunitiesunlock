import { Link } from "@tanstack/react-router";

import { AccountTypes } from "@/components/account/AccountTypes";
import { MentorHome } from "@/components/account/MentorHome";
import { SchoolHome } from "@/components/account/SchoolHome";
import { StudentDetails } from "@/components/account/StudentDetails";
import { LiveNotices } from "@/components/live/parts";
import { StudentSchool } from "@/components/account/StudentSchool";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { useAccount, type Account } from "@/lib/account/use-account";
import { useLogOut } from "@/lib/account/use-log-out";
import { site } from "@/lib/site";
import { MentorStatus } from "./MentorStatus";
import { useStudy } from "@/lib/study/store";

export function AccountDashboard() {
  const account = useAccount();
  const title =
    account.status === "student"
      ? `Hello, ${account.student.preferred_name}`
      : account.status === "mentor"
        ? `Hello, ${account.mentor.full_name}`
        : account.status === "school"
          ? account.school.name
          : account.status === "new"
            ? account.admin
              ? "Administrator"
              : "Finish your account"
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
      if (account.suspended)
        return (
          <p className="text-lg">
            Your account is paused. Contact us if you think this is a mistake.
          </p>
        );
      if (account.admin)
        return (
          <p className="text-lg">
            Welcome. Open the admin pages above to review applications, record consent and link
            students with mentors.
          </p>
        );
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
            . Joining for your school?{" "}
            <Link
              to="/register-school"
              className="font-semibold text-primary underline underline-offset-4"
            >
              Go to school accounts
            </Link>
            .
          </p>
          <StudentDetails chosen={study.setup?.subjects ?? []} />
        </>
      ) : (
        <Loading />
      );
    case "school":
      return account.suspended ? (
        <p className="text-lg">
          Your account is paused. Contact us if you think this is a mistake.
        </p>
      ) : (
        <SchoolHome school={account.school} />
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
      if (account.suspended)
        return (
          <p className="text-lg">
            Your account is paused. Contact us if you think this is a mistake.
          </p>
        );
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
              your study plan, but not the AI study tutor or a mentor.
            </p>
          ) : null}
          <MentorStatus student={student} />
          <StudentSchool student={student} />
          <dl className="divide-y border-y text-lg">
            {rows.map(([label, value]) => (
              <div key={label} className="grid gap-1 py-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
                <dt className="font-semibold">{label}</dt>
                <dd className="break-words">{value}</dd>
              </div>
            ))}
          </dl>
          <section className="mt-10 grid gap-4 sm:grid-cols-2">
            {["Study Plan", "Planning", "Practice", "My Progress"].map((label) => (
              <div key={label} className="rounded-2xl border bg-tint p-5">
                <h2 className="text-xl font-bold">{label}</h2>
                <p className="mt-2 text-muted-foreground">
                  {label === "Practice" || label === "Study Plan"
                    ? "Available on this device. Account progress syncing is coming soon."
                    : "Coming soon. Your saved account activity will appear here."}
                </p>
              </div>
            ))}
          </section>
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
  const logOut = useLogOut();
  return (
    <div className="mt-12 border-t pt-6">
      <p className="break-words text-muted-foreground">Logged in as {email}</p>
      <button
        type="button"
        className={buttonClass("outline", "mt-3")}
        onClick={() => void logOut()}
      >
        {site.logoutLabel}
      </button>
    </div>
  );
}
