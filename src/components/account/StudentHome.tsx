import { Link } from "@tanstack/react-router";

import { buttonClass } from "@/components/site/buttons";
import type { DashboardSection } from "@/lib/account/dashboard-sections";
import { numberOf } from "@/lib/account/number";
import { studentReview } from "@/lib/account/review";
import { useMySchool } from "@/lib/account/school";
import type { Account } from "@/lib/account/use-account";
import { site } from "@/lib/site";

import { ApplicationReceived } from "./MentorApplication";
import { MentorStatus } from "./MentorStatus";
import { MyMessages } from "./MyMessages";
import { ReviewNotice } from "./ReviewNotice";
import { Settings } from "./Settings";
import { StudentBoxes } from "./StudentBoxes";
import { StudentSchool } from "./StudentSchool";

export function StudentHome({
  account,
  section,
}: {
  account: Extract<Account, { status: "student" }>;
  section: DashboardSection;
}) {
  const { student } = account;
  const number = numberOf(student);
  const group = useMySchool(student.user_id, student.school_id !== null);
  return (
    <>
      <ReviewNotice student={student} />
      {student.consent_status === "pending" && studentReview(student) !== "rejected" ? (
        <p className="mb-8 rounded-2xl border-2 border-foreground px-5 py-4 text-lg">
          We still need your parent or guardian’s consent. Until then, you can use practice and your
          study plan, but not the AI study tutor, a mentor or messages.
        </p>
      ) : null}
      {account.applied?.status === "pending" && section === "overview" ? (
        <div className="mb-8">
          <ApplicationReceived student />
        </div>
      ) : null}
      {section === "mentor" ? (
        <MentorStatus student={student} />
      ) : section === "school" ? (
        <StudentSchool student={student} />
      ) : section === "messages" ? (
        <MyMessages who={student.user_id} side="student" grouped={student.school_id !== null} />
      ) : section === "profile" ? (
        <>
          <h2 className="mb-8 text-3xl font-bold">Profile</h2>
          <Settings account={account} />
        </>
      ) : (
        <>
          {number ? (
            <p className="mb-6 text-lg">
              Your student number is <strong>{number}</strong>.
            </p>
          ) : null}
          {student.school_id === null || group.data ? (
            <p className="mb-6 text-lg">
              Your group is <strong>{group.data?.name ?? site.owner}</strong>.
            </p>
          ) : null}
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
    </>
  );
}
