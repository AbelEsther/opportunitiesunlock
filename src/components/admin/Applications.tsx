import { useState } from "react";

import { FormError } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import type { AdminData } from "@/lib/account/admin";
import type { SignUpTab } from "@/lib/account/admin-sections";
import { reviewOf } from "@/lib/account/review";
import { reviewStudent, signUps } from "@/lib/account/sign-ups";
import { supabase } from "@/integrations/supabase/client";
import { wat } from "@/lib/live/time";

import { Tabs } from "./board";
import { DeleteAccount } from "./DeleteAccount";
import { Confirm, MentorReview, useAction } from "./People";
import { SchoolList } from "./Schools";
import { matches, SearchBox } from "./SearchBox";

type Student = AdminData["students"][number];
type Mentor = AdminData["mentors"][number];

/** One place to approve or reject every new student, mentor and school. */
export function Applications({ data, tab }: { data: AdminData; tab: SignUpTab }) {
  const [search, setSearch] = useState("");
  const all = signUps(data);
  const { rejected } = all;
  const isStudent = ({ user_id }: Mentor) =>
    data.students.some((student) => student.user_id === user_id);
  const person = (row: Student | Mentor) => {
    const guardian = data.guardians.get(row.user_id);
    return matches(search, [
      row.full_name,
      row.email,
      ...row.subjects,
      "state" in row ? row.state : "",
      guardian?.guardian_name,
      guardian?.guardian_email,
    ]);
  };
  const school = (row: AdminData["schools"][number]) =>
    matches(search, [row.name, row.town, row.state, row.contact_name, row.phone, row.email]);
  const shown =
    tab === "rejected"
      ? rejected
      : {
          students: tab === "students" ? all.students : [],
          mentors: tab === "mentors" ? all.mentors : [],
          schools: tab === "schools" ? all.schools : [],
        };
  const total = shown.students.length + shown.mentors.length + shown.schools.length;
  const students = shown.students.filter(person);
  const mentors = shown.mentors.filter(person);
  const schools = shown.schools.filter(school);
  const list = "mt-6 max-w-4xl divide-y border-y";
  return (
    <section aria-labelledby="applications">
      <h2 id="applications" className="text-3xl font-bold">
        Applications
      </h2>
      <p className="mb-6 mt-2 max-w-2xl text-lg">
        Review everyone who signs up, then approve or reject them. They see your answer when they
        log in: we do not email them. A school approves its own teachers.
      </p>
      <Tabs
        section="applications"
        tab={tab}
        tabs={[
          ["students", `Students (${all.students.length})`],
          ["mentors", `Mentors (${all.mentors.length})`],
          ["schools", `Schools (${all.schools.length})`],
          [
            "rejected",
            `Rejected (${rejected.students.length + rejected.mentors.length + rejected.schools.length})`,
          ],
        ]}
      />
      {total ? (
        <div className="mt-6">
          <SearchBox
            label="Search applications"
            placeholder="Name, email, subject or state"
            value={search}
            onChange={setSearch}
          />
        </div>
      ) : null}
      {students.length + mentors.length + schools.length === 0 ? (
        <p className="mt-6 text-lg">
          {total
            ? "Nothing matches."
            : tab === "rejected"
              ? "Nobody has been rejected."
              : `No ${tab} are waiting.`}
        </p>
      ) : null}
      {students.length ? (
        <>
          {tab === "rejected" ? <h3 className="mt-8 text-2xl font-bold">Students</h3> : null}
          <ul className={list}>
            {students.map((student) => (
              <StudentReview
                key={student.user_id}
                student={student}
                guardian={data.guardians.get(student.user_id)}
              />
            ))}
          </ul>
        </>
      ) : null}
      {mentors.length ? (
        <>
          {tab === "rejected" ? <h3 className="mt-8 text-2xl font-bold">Mentors</h3> : null}
          <ul className={list}>
            {mentors.map((mentor) =>
              tab === "rejected" ? (
                <RejectedMentor key={mentor.user_id} mentor={mentor} student={isStudent(mentor)} />
              ) : (
                <MentorReview key={mentor.user_id} mentor={mentor} student={isStudent(mentor)} />
              ),
            )}
          </ul>
        </>
      ) : null}
      {schools.length ? (
        <>
          {tab === "rejected" ? <h3 className="mt-8 text-2xl font-bold">Schools</h3> : null}
          <SchoolList data={data} schools={schools} />
        </>
      ) : null}
    </section>
  );
}

function StudentReview({
  student,
  guardian,
}: {
  student: Student;
  guardian: ReturnType<AdminData["guardians"]["get"]>;
}) {
  const { busy, error, run } = useAction();
  const [note, setNote] = useState("");
  const { review_status, review_note, reviewed_at } = reviewOf(student);
  const rejected = review_status === "rejected";
  const rows = [
    ["Subjects", student.subjects.join(", ")],
    ["Exam year", String(student.exam_year)],
    ["State", student.state],
    ["Age", student.is_adult ? "18 or over" : "Under 18"],
    ...(guardian
      ? [["Parent or guardian", `${guardian.guardian_name}, ${guardian.guardian_email}`]]
      : []),
    ...(student.consent_status === "pending"
      ? [["Consent", "Not recorded yet. You record it under Parental consent."]]
      : []),
    ...(rejected && reviewed_at ? [["Rejected", wat(reviewed_at)]] : []),
    ...(rejected && review_note ? [["Your note", review_note]] : []),
  ];
  return (
    <li className="py-6">
      <p className="text-xl font-bold">{student.full_name}</p>
      <p className="break-words text-muted-foreground">
        {student.email}, joined {wat(student.created_at)}
      </p>
      <dl className="mt-3 grid max-w-3xl gap-1 [&_dd]:inline [&_dd]:break-words [&_dt]:inline [&_dt]:font-semibold">
        {rows.map(([name, value]) => (
          <div key={name}>
            <dt>{name}: </dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {rejected ? null : (
        <label className="mt-4 block max-w-xl font-semibold">
          Reason, if you reject them (optional)
          <input
            className="mt-2 min-h-12 w-full rounded-xl border-2 border-input bg-background px-4 font-normal"
            maxLength={1000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy}
          aria-label={`Approve ${student.full_name}`}
          className={buttonClass("cta", "min-h-11 px-5 disabled:opacity-60")}
          onClick={() => void run(() => reviewStudent(student.user_id, true))}
        >
          Approve
        </button>
        {rejected ? (
          <DeleteAccount id={student.user_id} name={student.full_name}>
            This removes their account, details, study plan, scores and quiz results. They would
            have to sign up again.
          </DeleteAccount>
        ) : (
          <Confirm
            busy={busy}
            label="Reject"
            title={`Reject ${student.full_name}?`}
            onConfirm={() => void run(() => reviewStudent(student.user_id, false, note))}
          >
            They will see that their account was not approved, with your reason if you wrote one.
            They can still practise. You can approve them later under Rejected.
          </Confirm>
        )}
      </div>
      <FormError>{error}</FormError>
    </li>
  );
}

function RejectedMentor({ mentor, student }: { mentor: Mentor; student: boolean }) {
  const { busy, error, run } = useAction();
  return (
    <li className="py-6">
      <p className="text-xl font-bold">{mentor.full_name}</p>
      <p className="break-words text-muted-foreground">
        {mentor.email}. {mentor.subjects.join(", ")}.
        {mentor.reviewed_at ? ` Rejected ${wat(mentor.reviewed_at)}.` : ""}
      </p>
      {mentor.review_note ? (
        <p className="mt-2 break-words">Your note: {mentor.review_note}</p>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-3">
        <Confirm
          quiet={false}
          busy={busy}
          label="Approve"
          title={`Approve ${mentor.full_name}?`}
          onConfirm={() =>
            void run(() =>
              supabase.rpc("admin_review_mentor", {
                p_mentor_id: mentor.user_id,
                p_decision: "approved",
              }),
            )
          }
        >
          They may work with students under 18. Approve only if you have checked who they are and
          spoken to a referee.
          {student
            ? " Their student account becomes a mentor account, and their study work is deleted."
            : ""}
        </Confirm>
        {/* Deleting would also take away the student account they still use. */}
        {student ? null : (
          <DeleteAccount id={mentor.user_id} name={mentor.full_name}>
            This removes their account and details. They would have to apply again.
          </DeleteAccount>
        )}
      </div>
      <FormError>{error}</FormError>
    </li>
  );
}
