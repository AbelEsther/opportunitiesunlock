import { Link, Navigate, useSearch } from "@tanstack/react-router";

import { AdminOffers } from "@/components/admin/AdminOffers";
import { AccountTypes } from "@/components/account/AccountTypes";
import { Incoming } from "@/components/account/Incoming";
import { MentorStudents } from "@/components/account/MentorStudents";
import { TwoFactorGate } from "@/components/account/TwoFactor";
import type { Tables } from "@/integrations/supabase/types";
import { MentorHome } from "@/components/account/MentorHome";
import { ClassDesk } from "@/components/admin/ClassDesk";
import { Finished } from "@/components/admin/Finished";
import { CreateQuizHere } from "@/components/live/HostTools";
import { PageTabs } from "@/components/site/PageTabs";
import { classTabs, finishedTabs } from "@/lib/account/admin-sections";
import { SetUpGame } from "@/components/games/SetUpGame";
import { MenteeTutorUse } from "@/components/admin/TutorUse";
import { Oversight } from "@/components/admin/Inbox";
import { RequestsDesk } from "@/components/admin/RequestsDesk";
import { toCheck, useMentorRequests } from "@/lib/account/links";
import { useGroupAsks } from "@/lib/account/mentor-asks";
import { groupWord } from "@/lib/account/school";
import { SchoolInvite, useSchoolInvite } from "@/components/account/SchoolAdmins";
import { MyMessages } from "@/components/account/MyMessages";
import { SchoolLog } from "@/components/account/SchoolLog";
import { SchoolHome } from "@/components/account/SchoolHome";
import { StudentDetails } from "@/components/account/StudentDetails";
import { LiveNotices } from "@/components/live/parts";
import { StudentHome } from "@/components/account/StudentHome";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { teachingParts, type DashboardSection } from "@/lib/account/dashboard-sections";
import { useAdminAccess } from "@/lib/account/security";
import { unreadChats, useChats } from "@/lib/account/chats";
import { unreadIn, useMyMessages } from "@/lib/account/messages";
import { useAccount, type Account } from "@/lib/account/use-account";
import { useLogOut } from "@/lib/account/use-log-out";
import { site } from "@/lib/site";
import { useStudy } from "@/lib/study/store";

export function AccountDashboard({ section }: { section: DashboardSection }) {
  const account = useAccount();
  const fresh = account.status === "new" && !account.admin && !account.suspended;
  // An approved mentor can be invited to be an administrator too.
  const asked = fresh || (account.status === "mentor" && !account.suspended);
  const access = useAdminAccess(asked || ("admin" in account && account.admin)).data;
  const schoolInvite = useSchoolInvite(asked).data;
  const beside = account.status === "new" && !account.suspended ? account.mentor : null;
  const offered =
    (fresh && (access?.can_claim === true || Boolean(access?.invited_by))) ||
    (account.status === "mentor" && Boolean(access?.invited_by) && access?.other_type === false);
  const invited = asked && Boolean(schoolInvite);
  const title =
    account.status === "student"
      ? `Hello, ${account.student.preferred_name}`
      : account.status === "mentor"
        ? `Hello, ${account.mentor.full_name}`
        : account.status === "school"
          ? account.school.name
          : account.status === "new"
            ? account.admin
              ? beside
                ? "My mentoring"
                : "Administrator"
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
      {"admin" in account && account.admin && !beside ? (
        <Link to="/admin" className={buttonClass("cta", "mb-10")}>
          Open the admin pages
        </Link>
      ) : null}
      {/* Without the student form, which would give this email the wrong type of account. */}
      {offered ? (
        <AdminOffers />
      ) : invited && schoolInvite ? (
        <SchoolInvite school={schoolInvite} />
      ) : null}
      {fresh && (offered || invited) ? null : beside && "email" in account ? (
        <Mentoring mentor={beside} email={account.email} section={section} />
      ) : (
        <Body account={account} section={section} />
      )}
      {/* The owner asked for no log out on dashboard pages. It is in the Account menu, and on Settings or My details.
          Someone who cannot go on yet, because their account is new or paused, still gets it here. */}
      {"email" in account && !beside && (account.status === "new" || account.suspended) ? (
        <LogOut email={account.email} />
      ) : null}
    </StudyPage>
  );
}

/** The mentor side of an administrator’s account. Messages and their details are with the rest of the account. */
function Mentoring({
  mentor,
  email,
  section,
}: {
  mentor: Tables<"mentors">;
  email: string;
  section: DashboardSection;
}) {
  const access = useAdminAccess();
  const { open } = useSearch({ strict: false }) as { open?: string };
  if (section === "messages")
    return (
      <Navigate to="/admin" search={{ section: "inbox", ...(open ? { open } : {}) }} replace />
    );
  if (section === "details") return <Navigate to="/settings" replace />;
  if (access.isPending) return <Loading />;
  return (
    <TwoFactorGate
      ok={!access.data?.owner_set || access.data.two_factor_ok}
      why="Every administrator needs this, for their mentoring too. As well as your password, you will need a code from an app on your phone."
    >
      <MentorHome
        account={{ status: "mentor", email, mentor, suspended: false, admin: true }}
        section={section}
      />
    </TwoFactorGate>
  );
}

const Paused = () => (
  <p className="text-lg">
    Your account is paused. If you belong to a school or organisation, ask its main admin. If not,
    contact us.
  </p>
);

function Body({ account, section }: { account: Account; section: DashboardSection }) {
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
      if (account.suspended) return <Paused />;
      // Everything an administrator needs is there.
      if (account.admin) return <Navigate to="/admin" replace />;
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
        <Paused />
      ) : (
        <SchoolPages school={account.school} mentor={account.mentor} section={section} />
      );
    case "mentor":
      return account.suspended ? <Paused /> : <MentorHome account={account} section={section} />;
    case "student": {
      if (account.suspended) return <Paused />;
      return <StudentHome account={account} section={section} />;
    }
  }
}

/** Each part opens from the side menu. A paused or new school has only its overview and messages. */
function SchoolPages({
  school,
  mentor,
  section,
}: {
  school: Extract<Account, { status: "school" }>["school"];
  mentor: Tables<"mentors"> | null;
  section: DashboardSection;
}) {
  // Never empty for someone who can open this page.
  const who = school.owner_id ?? "";
  if (section === "messages") return <MyMessages who={who} side="school" grouped />;
  if (school.status !== "active") return <SchoolHome school={school} part="overview" />;
  // A main or second admin who mentors in this school too.
  if (mentor && section === "tutor") return <MenteeTutorUse id={mentor.user_id} />;
  if (mentor && (section === "students" || section === "plans"))
    return (
      <>
        <Incoming id={mentor.user_id} kind="mentor" />
        <MentorStudents id={mentor.user_id} grouped view={section === "plans" ? "plan" : "work"} />
      </>
    );
  switch (section) {
    case "game":
      return <SetUpGame />;
    case "requests":
      return <RequestsDesk who={who} school />;
    case "activity":
      return <SchoolLog who={who} />;
    case "chats":
      return <Oversight by="school" />;
    case "schedule":
    case "quiz":
    case "reports":
    case "class":
      return <Teaching school={school} section={section} />;
    case "teachers":
    case "members":
      return <SchoolHome school={school} part={section} />;
    default:
      return <SchoolHome school={school} part="overview" />;
  }
}

/** Classes and quizzes for a school or organisation, laid out as administrators have them. */
function Teaching({
  school,
  section,
}: {
  school: Tables<"schools">;
  section: (typeof teachingParts)[number]["section"];
}) {
  const { show } = useSearch({ strict: false }) as { show?: string };
  return (
    <>
      <PageTabs base="/dashboard" section={section} parts={teachingParts} />
      {section === "schedule" ? (
        <ClassDesk group tab={classTabs.find((name) => name === show) ?? "form"} />
      ) : section === "quiz" ? (
        <CreateQuizHere />
      ) : section === "reports" ? (
        <Finished group tab={finishedTabs.find((name) => name === show) ?? "quizzes"} />
      ) : (
        <SchoolHome school={school} part="class" />
      )}
    </>
  );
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
