import { Link } from "@tanstack/react-router";

import { AdminOffers } from "@/components/admin/AdminOffers";
import { AccountTypes } from "@/components/account/AccountTypes";
import { MentorHome } from "@/components/account/MentorHome";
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
import type { DashboardSection } from "@/lib/account/dashboard-sections";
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
  const access = useAdminAccess(fresh).data;
  const schoolInvite = useSchoolInvite(fresh).data;
  const offered = fresh && (access?.can_claim === true || Boolean(access?.invited_by));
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
      {/* Without the student form, which would give this email the wrong type of account. */}
      {offered ? (
        <AdminOffers />
      ) : fresh && schoolInvite ? (
        <SchoolInvite school={schoolInvite} />
      ) : (
        <Body account={account} section={section} />
      )}
      {/* The owner asked for no log out on a student’s Profile, and mentors’ My details has its own. */}
      {"email" in account &&
      section !== "profile" &&
      section !== "game" &&
      !(account.status === "mentor" && section === "details") ? (
        <LogOut email={account.email} />
      ) : null}
    </StudyPage>
  );
}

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
            students with mentors. You can also open the{" "}
            <Link
              to="/study-tutor"
              className="font-semibold text-primary underline underline-offset-4"
            >
              {site.tutorLabel}
            </Link>{" "}
            to see what students see.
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
        <SchoolPages school={account.school} section={section} />
      );
    case "mentor":
      return account.suspended ? (
        <p className="text-lg">
          Your account is paused. Contact us if you think this is a mistake.
        </p>
      ) : (
        <MentorHome account={account} section={section} />
      );
    case "student": {
      if (account.suspended)
        return (
          <p className="text-lg">
            Your account is paused. Contact us if you think this is a mistake.
          </p>
        );
      return <StudentHome account={account} section={section} />;
    }
  }
}

/** A school has no side bar, so its messages open from a link at the top. */
function SchoolPages({
  school,
  section,
}: {
  school: Extract<Account, { status: "school" }>["school"];
  section: DashboardSection;
}) {
  // Never empty for someone who can open this page.
  const who = school.owner_id ?? "";
  const unread = unreadIn(useMyMessages(who).data) + unreadChats(useChats(who).data);
  const open = section === "messages";
  const chats = section === "chats";
  const requests = section === "requests";
  const logs = section === "activity";
  const asks = useGroupAsks(who, school.status === "active").data;
  const waiting =
    toCheck(useMentorRequests(who, school.status === "active").data) +
    (asks?.filter(({ status }) => status === "pending").length ?? 0);
  return (
    <>
      <p className="mb-8 flex flex-wrap gap-3">
        <Link
          to="/dashboard"
          search={open ? {} : { section: "messages" }}
          className={buttonClass("outline")}
        >
          {open ? `Back to my ${groupWord(school)}` : `Messages${unread ? ` (${unread} new)` : ""}`}
        </Link>
        {school.status === "active" ? (
          <Link
            to="/dashboard"
            search={chats ? {} : { section: "chats" }}
            className={buttonClass("outline")}
          >
            {chats ? `Back to my ${groupWord(school)}` : "Your group’s chats"}
          </Link>
        ) : null}
        {school.status === "active" ? (
          <Link
            to="/dashboard"
            search={requests ? {} : { section: "requests" }}
            className={buttonClass("outline")}
          >
            {requests
              ? `Back to my ${groupWord(school)}`
              : `Mentor requests${waiting ? ` (${waiting} to check)` : ""}`}
          </Link>
        ) : null}
        {school.status === "active" ? (
          <Link
            to="/dashboard"
            search={logs ? {} : { section: "activity" }}
            className={buttonClass("outline")}
          >
            {logs ? `Back to my ${groupWord(school)}` : "Activity log"}
          </Link>
        ) : null}
      </p>
      {open ? (
        <MyMessages who={who} side="school" grouped />
      ) : requests && school.status === "active" ? (
        <RequestsDesk who={who} school />
      ) : logs && school.status === "active" ? (
        <SchoolLog who={who} />
      ) : chats && school.status === "active" ? (
        <Oversight by="school" />
      ) : (
        <SchoolHome school={school} />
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
