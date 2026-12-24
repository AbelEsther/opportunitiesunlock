import { EditProfile } from "@/components/account/EditProfile";
import { MessageUs } from "@/components/account/MessageUs";
import { Link } from "@tanstack/react-router";
import { Copy } from "lucide-react";
import { useState } from "react";

import { matches, SearchBox } from "@/components/admin/SearchBox";
import { cancelAssignment, useWaitingFor } from "@/lib/account/links";
import { Confirm } from "@/components/live/Confirm";
import { RequestForm } from "@/components/live/Requests";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { showNumber } from "@/lib/account/number";
import { reviewOf } from "@/lib/account/review";
import {
  groupWord,
  useAccountAction,
  groupPeople,
  usePausedPeople,
  useSchoolNumbers,
  useSchoolPeople,
} from "@/lib/account/school";
import { useViewing } from "@/lib/account/view-as";
import { timeName, useMentorTimes } from "@/lib/account/mentor-time";
import { useSessionUser } from "@/lib/account/session";
import { site } from "@/lib/site";

import { FormError } from "./fields";
import { Incoming } from "./Incoming";
import { SchoolAdmins } from "./SchoolAdmins";
import { TeacherList } from "./TeacherList";

export type SchoolPart = "overview" | "teachers" | "members" | "class";

export function SchoolHome({ school, part }: { school: Tables<"schools">; part: SchoolPart }) {
  if (school.status !== "active") {
    const word = groupWord(school);
    const { rejected_at, review_note } = reviewOf(school);
    return (
      <div className="max-w-2xl text-lg">
        <h2 className="text-2xl font-bold">
          {rejected_at
            ? `We could not approve your ${word}`
            : school.status === "pending"
              ? `We have your ${word}’s details`
              : `Your ${word}’s account is paused`}
        </h2>
        <p className="mt-3">
          {rejected_at
            ? (review_note ?? "Contact us if you think this is a mistake.")
            : school.status === "pending"
              ? `We will contact ${school.contact_name} on ${school.phone} to agree how we work together. Then we will switch the account on, and your codes for teachers and students will appear here. ${school.contact_name} is the main admin, and can then invite one more.`
              : "You and your teachers cannot see your students right now. Contact us to open it again."}
        </p>
        <p className="mt-3">
          Questions? <MessageUs />.
        </p>
      </div>
    );
  }
  return <Active school={school} part={part} />;
}

function useIsMain(owner: string | null) {
  const user = useSessionUser()?.id;
  return useViewing() !== null || user === owner;
}

function Active({ school, part }: { school: Tables<"schools">; part: SchoolPart }) {
  const query = useSchoolPeople(school.id);
  const { busy, error, run } = useAccountAction();
  const numbers = useSchoolNumbers(school.id).data;
  const paused = usePausedPeople(school.id).data;
  const times = useMentorTimes().data;
  // Pausing and removing people is for the main admin only. The database checks it too.
  const main = useIsMain(school.owner_id);
  const names = (id: string) => (numbers?.[id] ? `${showNumber(numbers[id])}. ` : "");
  if (query.isError) {
    return (
      <div>
        <p className="text-lg">We could not load your school. Check your connection.</p>
        <button
          type="button"
          className={buttonClass("cta", "mt-6")}
          onClick={() => void query.refetch()}
        >
          Try again
        </button>
      </div>
    );
  }
  if (!query.data) return <Loading />;
  const teachers = query.data.teachers.filter(({ status }) => status !== "removed");
  const approved = teachers.filter(({ status }) => status === "approved");
  const { students } = query.data;
  const review = (p_mentor_id: string, p_decision: "approved" | "removed") => () =>
    void run(() => supabase.rpc("school_review_teacher", { p_mentor_id, p_decision }));

  if (part === "class")
    return (
      <section aria-labelledby="request-class" className="max-w-xl">
        <h2 id="request-class" className="text-3xl font-bold">
          Ask us for a class
        </h2>
        <p className="mb-6 mt-2 text-lg">
          Would you like Opportunities Unlock to teach a topic? Tell us which one.
        </p>
        <RequestForm group />
      </section>
    );
  if (part === "overview") {
    const waiting = teachers.length - approved.length;
    const alone = students.filter(({ teacher_id }) => !teacher_id).length;
    return (
      <div className="grid gap-14">
        <section aria-labelledby="overview">
          <h2 id="overview" className="text-3xl font-bold">
            Overview
          </h2>
          <div className="mt-6">
            <Incoming id={school.owner_id ?? ""} kind="school" />
          </div>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            <Total
              section="teachers"
              label="Teachers"
              value={`${teachers.length} of ${school.teacher_limit}`}
              note={waiting ? `${waiting} waiting for you to approve` : ""}
            />
            <Total
              section="members"
              label="Students"
              value={`${students.length} of ${school.student_limit}`}
              note={alone ? `${alone} without a mentor` : ""}
            />
          </ul>
        </section>
        <SchoolAdmins id={school.id} />
        <section aria-labelledby="codes">
          <h2 id="codes" className="text-3xl font-bold">
            Your codes
          </h2>
          <p className="mt-2 max-w-2xl text-lg">
            Teachers and students create their own accounts with their own emails, then enter a
            code. Share each code only with the right people.
          </p>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <Code
              title="Teacher code"
              code={school.teacher_code}
              help="Teachers create a mentor account, choose “With my school” and enter this. You approve each one under Teachers."
              kind="teacher"
            />
            <Code
              title="Student code"
              code={school.student_code}
              help="Students log in, open My school on their dashboard, and enter it. It links them straight away. They can also search for your school’s name, and then you approve each one here."
              kind="student"
            />
          </div>
        </section>
      </div>
    );
  }
  if (part === "teachers")
    return (
      <section aria-labelledby="teachers">
        <h2 id="teachers" className="text-3xl font-bold">
          Teachers ({teachers.length} of {school.teacher_limit})
        </h2>
        <TeacherList school={school.name} room={school.teacher_limit - teachers.length} />
        {teachers.length ? (
          <ul className="mt-8 max-w-4xl divide-y border-y">
            {teachers.map((teacher) => (
              <li
                key={teacher.mentor_id}
                className="flex flex-wrap items-center justify-between gap-4 py-4"
              >
                <div className="min-w-0 flex-1 basis-60">
                  <p className="break-words text-lg font-semibold">
                    {names(teacher.mentor_id)}
                    {teacher.full_name}
                  </p>
                  <p className="text-muted-foreground">
                    {teacher.status === "pending" ? "Waiting for you to approve them. " : ""}
                    {teacher.subjects.join(", ")}
                  </p>
                  {times?.[teacher.mentor_id] ? (
                    <p className="text-muted-foreground">
                      Would like to mentor for: {timeName(times[teacher.mentor_id]!)}
                    </p>
                  ) : null}
                  <PausedNote state={paused?.[teacher.mentor_id]} />
                  {teacher.status === "approved" ? (
                    <div className="mt-3">
                      <EditProfile kind="mentor" id={teacher.mentor_id} name={teacher.full_name} />
                    </div>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-3">
                  {teacher.status === "pending" ? (
                    <Confirm
                      cta
                      label="Approve"
                      title={`Approve ${teacher.full_name}?`}
                      text="They will be able to see the students you give them. Approve only people who work at your school."
                      yes="Approve"
                      onYes={review(teacher.mentor_id, "approved")}
                    />
                  ) : null}
                  {main && paused && teacher.status === "approved" ? (
                    <PauseButton
                      state={paused[teacher.mentor_id]}
                      name={teacher.full_name}
                      text="They cannot use their account or see any students until you restore them. Their students stay linked with them."
                      onSet={(on) => void run(() => groupPeople.pause(teacher.mentor_id, on))}
                    />
                  ) : null}
                  {main || teacher.status === "pending" ? (
                    <Confirm
                      label={teacher.status === "pending" ? "Turn down" : "Remove"}
                      title={`${teacher.status === "pending" ? "Turn down" : "Remove"} ${teacher.full_name}?`}
                      text={
                        teacher.status === "pending"
                          ? "They will not join your group."
                          : "They will lose access to your students straight away, and those students will have no teacher until you choose another."
                      }
                      yes={teacher.status === "pending" ? "Turn down" : "Remove"}
                      onYes={review(teacher.mentor_id, "removed")}
                    />
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-lg">
            No teachers have joined yet. Upload your list, or share your teacher code.
          </p>
        )}
        <FormError>{error}</FormError>
      </section>
    );
  return (
    <>
      <Incoming id={school.owner_id ?? ""} kind="school" />
      <section aria-labelledby="students">
        <h2 id="students" className="text-3xl font-bold">
          Students ({students.length} of {school.student_limit})
        </h2>
        {students.length ? (
          <SchoolStudents
            students={students}
            teachers={approved}
            names={names}
            busy={busy}
            paused={main ? paused : null}
            states={paused}
            onPause={(id, on) => void run(() => groupPeople.pause(id, on))}
            onRemove={(id) => void run(() => groupPeople.removeStudent(id))}
            onTakeBack={(student) => void run(() => cancelAssignment(student))}
            onAssign={(student, teacher) =>
              void run(() =>
                supabase.rpc("school_assign_student", {
                  p_student_id: student,
                  ...(teacher ? { p_mentor_id: teacher } : {}),
                }),
              )
            }
          />
        ) : (
          <p className="mt-3 text-lg">No students yet. Share your student code with them.</p>
        )}
      </section>
      <FormError>{error}</FormError>
      <p className="mt-10 max-w-2xl text-muted-foreground">
        Your students’ scores are not shown here yet.
      </p>
    </>
  );
}

/** A number on the overview that opens its own page. */
function Total({
  section,
  label,
  value,
  note,
}: {
  section: "teachers" | "members";
  label: string;
  value: string;
  note: string;
}) {
  return (
    <li>
      <Link
        to="/dashboard"
        search={{ section }}
        resetScroll={false}
        className="block h-full rounded-2xl border bg-tint p-5 hover:border-foreground"
      >
        <span className="block font-semibold">{label}</span>
        <span className="mt-2 block font-display text-3xl font-bold">{value}</span>
        {note ? <span className="mt-1 block">{note}</span> : null}
      </Link>
    </li>
  );
}

/** `state` is true when the group paused them, false when Opportunities Unlock did, and undefined when nobody has. */
const PausedNote = ({ state }: { state: boolean | undefined }) =>
  state === undefined ? null : (
    <p className="mt-1 font-semibold">
      {state ? "Paused" : `Paused by ${site.owner}. Only we can restore them.`}
    </p>
  );

function PauseButton({
  state,
  name,
  text,
  onSet,
}: {
  state: boolean | undefined;
  name: string;
  text: string;
  onSet: (on: boolean) => void;
}) {
  if (state === false) return null;
  return state ? (
    <button type="button" className={buttonClass("cta", "min-h-11")} onClick={() => onSet(false)}>
      Restore<span className="sr-only"> {name}</span>
    </button>
  ) : (
    <Confirm
      label="Pause"
      title={`Pause ${name}?`}
      text={text}
      yes="Pause"
      onYes={() => onSet(true)}
    />
  );
}

type People = NonNullable<ReturnType<typeof useSchoolPeople>["data"]>;
const PAGE = 30;

/** Each student with their mentor, and a way to choose, change or remove that mentor. */
function SchoolStudents({
  students,
  teachers,
  names,
  busy,
  paused,
  states,
  onPause,
  onRemove,
  onAssign,
  onTakeBack,
}: {
  students: People["students"];
  teachers: People["teachers"];
  names: (id: string) => string;
  busy: boolean;
  /** Null for someone who may not pause or remove students. */
  paused: Record<string, boolean> | null | undefined;
  states: Record<string, boolean> | null | undefined;
  onPause: (student: string, on: boolean) => void;
  onRemove: (student: string) => void;
  onAssign: (student: string, teacher?: string) => void;
  onTakeBack: (student: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [count, setCount] = useState(PAGE);
  const asked = useWaitingFor("account").data;
  const found = students.filter((row) =>
    matches(search, [
      names(row.student_id) + row.full_name,
      row.teacher_name ?? "no mentor",
      ...row.subjects,
    ]),
  );
  return (
    <>
      <p className="mb-5 mt-2 max-w-2xl text-lg">
        Choose a mentor for each student, or remove one. Your teachers are the mentors here. Each
        student has one mentor. A new mentor has to accept first, and any current mentor stays until
        then.
      </p>
      {students.length > 5 ? (
        <SearchBox
          label="Search students"
          placeholder="Name, number, subject or mentor"
          value={search}
          onChange={setSearch}
        />
      ) : null}
      <ul className="mt-4 max-w-4xl divide-y border-y">
        {found.slice(0, count).map((student) => {
          const waiting = student.consent_status === "pending";
          const other = teachers.filter(({ mentor_id }) => mentor_id !== student.teacher_id);
          return (
            <li
              key={student.student_id}
              className="flex flex-wrap items-center justify-between gap-4 py-4"
            >
              <div className="min-w-0 flex-1 basis-60">
                <p className="break-words text-lg font-semibold">
                  {names(student.student_id)}
                  {student.full_name}
                </p>
                <p className="text-muted-foreground">
                  {student.subjects.join(", ")}. Exam year {student.exam_year}.
                  {waiting ? " Waiting for a parent or guardian’s consent." : ""}
                </p>
                <p className="mt-1">
                  Mentor: <strong>{student.teacher_name ?? "none"}</strong>
                </p>
                {asked?.[student.student_id] ? (
                  <p>
                    Waiting for <strong>{asked[student.student_id]}</strong> to accept or reject.
                  </p>
                ) : null}
                <PausedNote state={states?.[student.student_id]} />
                <div className="mt-3">
                  <EditProfile kind="student" id={student.student_id} name={student.full_name} />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {asked?.[student.student_id] ? (
                  <Confirm
                    label="Take it back"
                    title={`Take back the request to ${asked[student.student_id]}?`}
                    text="Then you can choose another mentor for this student. We tell both of them."
                    yes="Take it back"
                    onYes={() => onTakeBack(student.student_id)}
                  />
                ) : waiting ||
                  !other.length ||
                  states?.[student.student_id] !== undefined ? null : (
                  <select
                    aria-label={`${student.teacher_id ? "Change the mentor" : "Assign a mentor"} for ${student.full_name}`}
                    className="min-h-11 max-w-full rounded-full border-2 border-input bg-background px-3 font-medium disabled:opacity-60"
                    disabled={busy}
                    value=""
                    onChange={(event) => onAssign(student.student_id, event.target.value)}
                  >
                    <option value="">
                      {student.teacher_id ? "Change mentor" : "Assign mentor"}
                    </option>
                    {other.map((teacher) => (
                      <option key={teacher.mentor_id} value={teacher.mentor_id}>
                        {teacher.full_name}
                      </option>
                    ))}
                  </select>
                )}
                {student.teacher_id ? (
                  <Confirm
                    label="Remove mentor"
                    title={`Remove ${student.teacher_name ?? "the mentor"} from ${student.full_name}?`}
                    text="The mentor will not see this student or their scores any more. You can choose a mentor again."
                    yes="Remove"
                    onYes={() => onAssign(student.student_id)}
                  />
                ) : null}
                {paused ? (
                  <>
                    <PauseButton
                      state={paused[student.student_id]}
                      name={student.full_name}
                      text="They cannot use their account until you restore them. Their plan and scores are kept."
                      onSet={(on) => onPause(student.student_id, on)}
                    />
                    <Confirm
                      label="Remove"
                      title={`Remove ${student.full_name}?`}
                      text="They leave your group and lose their mentor here. They keep their account, plan and scores with Opportunities Unlock, and you will not see them any more."
                      yes="Remove"
                      onYes={() => onRemove(student.student_id)}
                    />
                  </>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      {found.length ? null : <p className="mt-4">Nobody found.</p>}
      {found.length > count ? (
        <button
          type="button"
          className={buttonClass("outline", "mt-5")}
          onClick={() => setCount(count + PAGE)}
        >
          Show more ({found.length - count})
        </button>
      ) : null}
    </>
  );
}

function Code({
  title,
  code,
  help,
  kind,
}: {
  title: string;
  code: string;
  help: string;
  kind: "teacher" | "student";
}) {
  const { error, run } = useAccountAction();
  const [copied, setCopied] = useState("");
  const copy = () =>
    void navigator.clipboard.writeText(code).then(
      () => setCopied(code),
      () => setCopied(""),
    );
  return (
    <div className="rounded-2xl bg-tint p-5">
      <h3 className="text-xl font-bold">{title}</h3>
      <p className="mt-2 break-all font-mono text-2xl font-bold tracking-wide">{code}</p>
      <p className="mt-2">{help}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className={buttonClass("outline", "bg-background")} onClick={copy}>
          <Copy className="size-5" aria-hidden="true" />
          {copied === code ? "Copied" : "Copy"}
        </button>
        <Confirm
          label="Replace this code"
          title={`Replace the ${kind} code?`}
          text="The old code stops working straight away. People who have joined already are not affected."
          yes="Replace it"
          onYes={() => void run(() => supabase.rpc("school_new_code", { p_kind: kind }))}
        />
      </div>
      <FormError>{error}</FormError>
    </div>
  );
}
