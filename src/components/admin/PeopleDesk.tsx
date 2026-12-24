import { Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { useState } from "react";

import { EditProfile } from "@/components/account/EditProfile";
import { FormError } from "@/components/account/fields";
import {
  Mailbox,
  PaneBody,
  PaneHead,
  smallButton,
  useOpenMail,
  type MailItem,
} from "@/components/site/Mailbox";
import { supabase } from "@/integrations/supabase/client";
import type { AdminData } from "@/lib/account/admin";
import { canHaveStudents, change, OURS, schoolOfMentor, toSchool } from "@/lib/account/groups";
import { cancelAssignment, useWaitingFor } from "@/lib/account/links";
import { numberOf } from "@/lib/account/number";
import { studentReview } from "@/lib/account/review";
import { site } from "@/lib/site";

import { Ask } from "./Ask";
import { plural } from "./board";
import { PersonCard } from "./PersonCard";
import { Card, Choose, Facts } from "./Choose";
import { DeleteAccount } from "./DeleteAccount";
import { StartFollowUp } from "./FollowUpForm";
import { OutcomeCard } from "./OutcomeCard";
import { MakeAdmin } from "./MakeAdmin";
import { MentorDetails } from "./MentorDetails";
import { useAction } from "./People";
import { matches } from "./SearchBox";

export type Student = AdminData["students"][number];
export type Mentor = AdminData["mentors"][number];

const day = (date: string) => format(parseISO(date), "d MMM yyyy");
export const withNumber = (person: Student | Mentor) => {
  const number = numberOf(person);
  return `${person.full_name}${number ? ` (${number})` : ""}`;
};
export const groupName = (data: AdminData, id: string | null) =>
  data.schools.find((school) => school.id === id)?.name ?? site.owner;
/** Every group someone can move to, except the one they are in. */
const groups = (data: AdminData, now: string | null) => [
  ...(now === null ? [] : [{ id: OURS, name: site.owner }]),
  ...data.schools
    .filter(({ id, status }) => status === "active" && id !== now)
    .map(({ id, name }) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name)),
];

function GroupFilter({
  data,
  value,
  onChange,
}: {
  data: AdminData;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <select
      aria-label="Show the group"
      className="min-h-11 w-full rounded-full border bg-background px-4"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">Every group</option>
      <option value={OURS}>{site.owner}</option>
      {data.schools
        .filter(({ status }) => status !== "pending")
        .map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
    </select>
  );
}
const inGroup = (school: string | null, group: string) =>
  group === "" || school === toSchool(group);

const standing = (student: Student) =>
  student.suspended
    ? "Paused"
    : studentReview(student) === "pending"
      ? "To review"
      : studentReview(student) === "rejected"
        ? "Rejected"
        : null;

export function Students({ data }: { data: AdminData }) {
  const [open, setOpen] = useOpenMail();
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("");
  const [only, setOnly] = useState<"all" | "none">("all");
  const mentorName = (id: string | null) =>
    data.mentors.find(({ user_id }) => user_id === id)?.full_name;
  const shown = data.students.filter(
    (row) =>
      inGroup(row.school_id, group) &&
      (only === "all" || row.mentor_id === null) &&
      matches(search, [
        row.full_name,
        row.email,
        numberOf(row),
        groupName(data, row.school_id),
        mentorName(row.mentor_id),
        ...row.subjects,
        data.guardians.get(row.user_id)?.guardian_name,
      ]),
  );
  const chosen = data.students.find(({ user_id }) => user_id === open);
  return (
    <section aria-labelledby="students">
      <h2 id="students" className="text-3xl font-bold">
        Students ({data.students.length})
      </h2>
      <p className="mb-5 mt-2 max-w-3xl">
        Open a student to choose their school, organisation or mentor.
      </p>
      <Mailbox
        label="Students"
        items={shown.map((row): MailItem => {
          const flag = standing(row);
          return {
            id: row.user_id,
            name: withNumber(row),
            about: groupName(data, row.school_id),
            preview: row.mentor_id
              ? `Mentor: ${mentorName(row.mentor_id) ?? "chosen"}`
              : "No mentor",
            at: row.created_at,
            ...(flag ? { flag: { text: flag, tone: "plain" as const } } : {}),
          };
        })}
        open={open}
        onOpen={setOpen}
        search={{ label: "Search students", value: search, onChange: setSearch }}
        empty="No students found."
        placeholder="Choose a student to see their details."
        filters={
          <div className="grid gap-2">
            <GroupFilter data={data} value={group} onChange={setGroup} />
            <select
              aria-label="Show"
              className="min-h-11 w-full rounded-full border bg-background px-4"
              value={only}
              onChange={(event) => setOnly(event.target.value as typeof only)}
            >
              <option value="all">With or without a mentor</option>
              <option value="none">Without a mentor</option>
            </select>
          </div>
        }
      >
        {chosen ? (
          <StudentPane
            key={chosen.user_id}
            data={data}
            student={chosen}
            onBack={() => setOpen(null)}
          />
        ) : null}
      </Mailbox>
    </section>
  );
}

function StudentPane({
  data,
  student,
  onBack,
}: {
  data: AdminData;
  student: Student;
  onBack: () => void;
}) {
  const { busy, error, run } = useAction();
  const waitingFor = useWaitingFor("admin").data?.[student.user_id];
  const review = studentReview(student);
  const guardian = data.guardians.get(student.user_id);
  const group = groupName(data, student.school_id);
  const mentor = data.mentors.find(({ user_id }) => user_id === student.mentor_id);
  const mentors = data.mentors.filter(
    (row) =>
      row.user_id !== student.mentor_id &&
      canHaveStudents(data, row) &&
      schoolOfMentor(data, row.user_id) === student.school_id,
  );
  const why =
    review !== "approved"
      ? "Approve this student under Applications first."
      : student.suspended
        ? "Restore this account first."
        : null;
  const noMentor =
    why ??
    (student.consent_status === "pending"
      ? "Record their parent or guardian’s consent before you choose a mentor."
      : null);
  return (
    <>
      <PaneHead
        name={withNumber(student)}
        about={student.email}
        onBack={onBack}
        actions={
          <>
            <Suspend person={student} />
            <DeleteAccount id={student.user_id} name={student.full_name}>
              This removes their account, details, study plan, scores and quiz results. They would
              have to sign up again.
            </DeleteAccount>
          </>
        }
      />
      <PaneBody label="Student">
        <FormError>{error}</FormError>
        <Card title="School or organisation">
          <p className="break-words text-lg">{group}</p>
          {why ? (
            <p className="mt-2 text-muted-foreground">{why}</p>
          ) : (
            <Choose
              label="Choose another group"
              button="Move"
              options={groups(data, student.school_id)}
              busy={busy}
              confirm={({ name }) => (
                <>
                  {student.full_name} moves from {group} to {name}, whose admins will see their full
                  name and subjects.{" "}
                  {mentor ? `They will no longer have ${mentor.full_name} as their mentor. ` : ""}
                  Their scores stay with them.
                </>
              )}
              onChoose={(id) =>
                void run(() =>
                  change("admin_move_student", {
                    p_student: student.user_id,
                    p_school: toSchool(id),
                  }),
                )
              }
            />
          )}
        </Card>
        <Card title="Mentor">
          <p className="mb-3 text-muted-foreground">
            A student has one mentor. A new mentor has to accept first, and any current mentor stays
            until then.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <p className="min-w-0 break-words text-lg">{mentor?.full_name ?? "No mentor"}</p>
            {student.mentor_id ? (
              <Ask
                label="Remove mentor"
                title={`Remove ${mentor?.full_name ?? "the mentor"} from ${student.full_name}?`}
                busy={busy}
                onYes={() =>
                  void run(() =>
                    supabase.rpc("admin_link_student", { p_student_id: student.user_id }),
                  )
                }
              >
                The mentor will not see this student or their scores any more. You can choose a
                mentor again.
              </Ask>
            ) : null}
          </div>
          {waitingFor ? (
            <div className="mt-3 flex flex-wrap items-center gap-3 border-t pt-3">
              <p className="min-w-0 break-words">
                Waiting for <strong>{waitingFor}</strong> to accept or reject.
              </p>
              <Ask
                label="Take it back"
                title={`Take back the request to ${waitingFor}?`}
                busy={busy}
                onYes={() => void run(() => cancelAssignment(student.user_id))}
              >
                Then you can choose another mentor for {student.full_name}. We tell both of them.
              </Ask>
            </div>
          ) : noMentor ? (
            <p className="mt-2 text-muted-foreground">{noMentor}</p>
          ) : mentors.length ? (
            <Choose
              label={student.mentor_id ? "Choose a different mentor" : "Choose a mentor"}
              button={student.mentor_id ? "Change mentor" : "Assign mentor"}
              options={mentors.map((row) => ({ id: row.user_id, name: withNumber(row) }))}
              busy={busy}
              onChoose={(id) =>
                void run(() =>
                  supabase.rpc("admin_link_student", {
                    p_student_id: student.user_id,
                    p_mentor_id: id,
                  }),
                )
              }
            />
          ) : (
            <p className="mt-2 text-muted-foreground">
              There is no {mentor ? "other " : ""}approved mentor in {group}. Move a mentor there
              first, or move this student.
            </p>
          )}
        </Card>
        <Card title="Details">
          <Facts
            rows={[
              ["Subjects", student.subjects.join(", ")],
              ["Exam year", String(student.exam_year)],
              ["State", student.state],
              ["Joined", day(student.created_at)],
              [
                "Age and consent",
                {
                  not_required: "18 or over",
                  pending: "Under 18. Consent waiting",
                  received: `Under 18. Consent recorded${student.consent_recorded_at ? ` ${day(student.consent_recorded_at)}` : ""}`,
                }[student.consent_status],
              ],
              ...(guardian
                ? ([
                    ["Parent or guardian", `${guardian.guardian_name}, ${guardian.guardian_email}`],
                  ] as const)
                : []),
            ]}
          />
          <div className="mt-4 border-t pt-4">
            <PersonCard id={student.user_id} adult={student.is_adult} />
          </div>
          <div className="mt-4 border-t pt-4">
            <EditProfile kind="student" id={student.user_id} />
          </div>
        </Card>
        <OutcomeCard id={student.user_id} name={student.full_name} />
        <StartFollowUp person={student.user_id} />
      </PaneBody>
    </>
  );
}

export function Mentors({ data }: { data: AdminData }) {
  const [open, setOpen] = useOpenMail();
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("");
  // The others are under Applications.
  const all = data.mentors.filter(
    (row) => row.status === "approved" || data.teachers.has(row.user_id),
  );
  const shown = all.filter(
    (row) =>
      inGroup(schoolOfMentor(data, row.user_id), group) &&
      matches(search, [
        row.full_name,
        row.email,
        numberOf(row),
        groupName(data, schoolOfMentor(data, row.user_id)),
        ...row.subjects,
      ]),
  );
  const chosen = all.find(({ user_id }) => user_id === open);
  return (
    <section aria-labelledby="mentors">
      <h2 id="mentors" className="text-3xl font-bold">
        Mentors ({all.length})
      </h2>
      <p className="mb-5 mt-2 max-w-3xl">
        Open a mentor to choose their school or organisation and their students, or to make them an
        admin too.
      </p>
      <Mailbox
        label="Mentors"
        items={shown.map((row): MailItem => {
          const students = data.students.filter(({ mentor_id }) => mentor_id === row.user_id);
          return {
            id: row.user_id,
            name: withNumber(row),
            about: groupName(data, schoolOfMentor(data, row.user_id)),
            preview: `${plural(students.length, "student")}. ${row.subjects.join(", ")}`,
            at: row.created_at,
            ...(canHaveStudents(data, row)
              ? {}
              : { flag: { text: mentorState(data, row), tone: "plain" as const } }),
          };
        })}
        open={open}
        onOpen={setOpen}
        search={{ label: "Search mentors", value: search, onChange: setSearch }}
        empty="No mentors found."
        placeholder="Choose a mentor to see their details."
        filters={<GroupFilter data={data} value={group} onChange={setGroup} />}
      >
        {chosen ? (
          <MentorPane
            key={chosen.user_id}
            data={data}
            mentor={chosen}
            onBack={() => setOpen(null)}
          />
        ) : null}
      </Mailbox>
    </section>
  );
}

const mentorState = (data: AdminData, mentor: Mentor) => {
  const teacher = data.teachers.get(mentor.user_id)?.status;
  return mentor.suspended
    ? "Paused"
    : mentor.status === "declined"
      ? "Rejected"
      : teacher === "removed"
        ? "Removed by school"
        : mentor.status === "pending" || teacher === "pending"
          ? "Waiting for school"
          : "Approved";
};

function MentorPane({
  data,
  mentor,
  onBack,
}: {
  data: AdminData;
  mentor: Mentor;
  onBack: () => void;
}) {
  const { busy, error, run } = useAction();
  const school = schoolOfMentor(data, mentor.user_id);
  const group = groupName(data, school);
  const ready = canHaveStudents(data, mentor);
  const students = data.students.filter(({ mentor_id }) => mentor_id === mentor.user_id);
  const waiting = useWaitingFor("admin").data;
  const free = data.students.filter(
    (row) =>
      !waiting?.[row.user_id] &&
      row.school_id === school &&
      row.mentor_id === null &&
      row.consent_status !== "pending" &&
      !row.suspended &&
      studentReview(row) === "approved",
  );
  return (
    <>
      <PaneHead
        name={withNumber(mentor)}
        about={mentor.email}
        onBack={onBack}
        actions={
          <>
            <Suspend person={mentor} />
            <DeleteAccount id={mentor.user_id} name={mentor.full_name}>
              This removes their account and details. Their students will have no mentor, and
              classes they were going to teach will be cancelled.
            </DeleteAccount>
          </>
        }
      />
      <PaneBody label="Mentor">
        <FormError>{error}</FormError>
        <Card title="Details">
          <Facts
            rows={[
              ["Full name", mentor.full_name],
              ["Subjects", mentor.subjects.join(", ")],
            ]}
          />
          <div className="my-4 border-y py-4">
            <PersonCard id={mentor.user_id} />
          </div>
          <EditProfile kind="mentor" id={mentor.user_id} />
        </Card>
        <Card title="School or organisation">
          <p className="break-words text-lg">
            {group}
            {ready ? "" : `. ${mentorState(data, mentor)}`}
          </p>
          {mentor.status === "approved" ? (
            <Choose
              label="Choose another group"
              button="Move"
              options={groups(data, school)}
              busy={busy}
              confirm={({ name }) => (
                <>
                  {mentor.full_name} moves from {group} to {name}, and can then mentor students
                  there.{" "}
                  {students.length
                    ? `${plural(students.length, "student")} in ${group} will have no mentor until you choose another. `
                    : ""}
                  {name === site.owner
                    ? "Only do this if you have checked them yourself, because their school did it before."
                    : ""}
                </>
              )}
              onChoose={(id) =>
                void run(() =>
                  change("admin_move_mentor", { p_mentor: mentor.user_id, p_school: toSchool(id) }),
                )
              }
            />
          ) : null}
        </Card>
        <Card title={`Students (${students.length})`}>
          {students.length ? (
            <ul className="divide-y">
              {students.map((row) => (
                <li
                  key={row.user_id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2"
                >
                  <Link
                    to="/admin"
                    search={{ section: "students", open: row.user_id }}
                    className="min-w-0 break-words font-semibold text-primary underline underline-offset-4"
                  >
                    {withNumber(row)}
                  </Link>
                  <Ask
                    label="Remove"
                    title={`Remove ${row.full_name} from ${mentor.full_name}?`}
                    busy={busy}
                    onYes={() =>
                      void run(() =>
                        supabase.rpc("admin_link_student", { p_student_id: row.user_id }),
                      )
                    }
                  >
                    {mentor.full_name} will not see this student or their scores any more.
                  </Ask>
                </li>
              ))}
            </ul>
          ) : (
            <p>No students yet.</p>
          )}
          {ready && free.length ? (
            <Choose
              label="Choose a student without a mentor"
              button="Send assignment"
              options={free.map((row) => ({ id: row.user_id, name: withNumber(row) }))}
              busy={busy}
              onChoose={(id) =>
                void run(() =>
                  supabase.rpc("admin_link_student", {
                    p_student_id: id,
                    p_mentor_id: mentor.user_id,
                  }),
                )
              }
            />
          ) : ready ? (
            <p className="mt-2 text-muted-foreground">
              Every student in {group} who can have a mentor has one, or is waiting for a mentor’s
              answer.
            </p>
          ) : null}
        </Card>
        <MakeAdmin data={data} mentor={mentor} />
        <StartFollowUp person={mentor.user_id} />
        <Card title="Application">
          <MentorDetails mentor={mentor} />
        </Card>
      </PaneBody>
    </>
  );
}

function Suspend({ person }: { person: Student | Mentor }) {
  const { busy, error, run } = useAction();
  const set = (suspended: boolean) =>
    void run(() =>
      supabase.rpc("admin_set_suspended", { p_user_id: person.user_id, p_suspended: suspended }),
    );
  return (
    <div>
      {person.suspended ? (
        <button
          type="button"
          disabled={busy}
          className={smallButton("outline", "disabled:opacity-60")}
          onClick={() => set(false)}
        >
          Restore
        </button>
      ) : (
        <Ask
          label="Pause"
          title={`Pause ${person.full_name}’s account?`}
          busy={busy}
          onYes={() => set(true)}
        >
          They will not be able to use the tutor or mentoring until you restore it. Use this if a
          parent withdraws consent, or if you are worried about someone’s behaviour.
        </Ask>
      )}
      <FormError>{error}</FormError>
    </div>
  );
}
