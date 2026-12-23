import { Link } from "@tanstack/react-router";

import { buttonClass } from "@/components/site/buttons";
import { WithSideMenu, type SideGroup } from "@/components/site/SideMenu";
import type { DashboardSection } from "@/lib/account/dashboard-sections";
import type { Account } from "@/lib/account/use-account";
import { site } from "@/lib/site";

import { MentorStatus } from "./MentorStatus";
import { Settings } from "./Settings";
import { StudentBoxes } from "./StudentBoxes";
import { StudentSchool } from "./StudentSchool";

const groups: SideGroup[] = [
  {
    name: "My account",
    items: [
      { section: "overview", label: "Overview" },
      { section: "profile", label: "Profile" },
      { section: "mentor", label: "My mentor" },
      { section: "school", label: "My school" },
    ],
  },
  {
    name: "Study",
    items: [
      { to: "/study-plan", label: site.planLabel },
      { to: "/practice", label: site.practiceLabel },
      { to: "/my-progress", label: site.progressLabel },
      { to: "/game-room", label: site.gamesLabel },
      { to: "/study-tutor", label: site.tutorLabel },
      { to: "/my-notes", label: "My Notes" },
    ],
  },
  {
    name: "Live",
    items: [
      { to: "/live-classes", label: site.classesLabel },
      { to: "/live-quizzes", label: site.liveQuizzesLabel },
    ],
  },
];

export function StudentHome({
  account,
  section,
}: {
  account: Extract<Account, { status: "student" }>;
  section: DashboardSection;
}) {
  const { student } = account;
  return (
    <WithSideMenu title="Student menu" base="/dashboard" current={section} groups={groups}>
      {student.consent_status === "pending" ? (
        <p className="mb-8 rounded-2xl border-2 border-foreground px-5 py-4 text-lg">
          We still need your parent or guardian’s consent. Until then, you can use practice and your
          study plan, but not the AI study tutor or a mentor.
        </p>
      ) : null}
      {section === "mentor" ? (
        <MentorStatus student={student} />
      ) : section === "school" ? (
        <StudentSchool student={student} />
      ) : section === "profile" ? (
        <>
          <h2 className="mb-8 text-3xl font-bold">Profile</h2>
          <Settings account={account} />
        </>
      ) : (
        <>
          <StudentBoxes />
          <div className="flex flex-wrap gap-3">
            <Link to="/study-tutor" className={buttonClass("cta")}>
              Open the {site.tutorLabel}
            </Link>
            <Link to="/live-classes" className={buttonClass("outline")}>
              See {site.classesLabel.toLowerCase()}
            </Link>
          </div>
        </>
      )}
    </WithSideMenu>
  );
}
