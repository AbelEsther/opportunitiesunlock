import { Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { useState, type ReactNode } from "react";

import { useCaseCounts } from "@/components/admin/Cases";
import { MentorDetails } from "@/components/admin/MentorDetails";
import { matches, SearchBox } from "@/components/admin/SearchBox";
import { DeleteAccount } from "@/components/admin/DeleteAccount";
import { FormError } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import type { AdminSearch, PeopleSection } from "@/lib/account/admin-sections";
import { useRefreshAdmin, type AdminData } from "@/lib/account/admin";
import { friendly } from "@/lib/account/details";
import { numberOf } from "@/lib/account/number";
import { studentReview } from "@/lib/account/review";
import { signUps } from "@/lib/account/sign-ups";
import { site } from "@/lib/site";

const day = (date: string) => format(parseISO(date), "d MMM yyyy");
const small = "min-h-11 px-5";
const linkClass = "break-all font-semibold text-primary underline underline-offset-4";

export function useAction() {
  const refresh = useRefreshAdmin();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (action: () => PromiseLike<{ error: { message: string } | null }>) => {
    setBusy(true);
    setError("");
    const result = await action();
    if (result.error) setError(friendly(result.error));
    else await refresh();
    setBusy(false);
  };
  return { busy, error, run };
}

export function Confirm({
  label,
  title,
  children,
  busy,
  onConfirm,
  quiet = true,
}: {
  label: string;
  title: string;
  children: ReactNode;
  busy: boolean;
  onConfirm: () => void;
  quiet?: boolean;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger
        disabled={busy}
        className={buttonClass(quiet ? "outline" : "cta", `${small} disabled:opacity-60`)}
      >
        {label}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-base">{children}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className={buttonClass("outline", "mt-0")}>Cancel</AlertDialogCancel>
          <AlertDialogAction className={buttonClass("cta")} onClick={onConfirm}>
            {label}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function Number({ person }: { person: Student | Mentor }) {
  const number = numberOf(person);
  return number ? (
    <span className="mr-2 rounded-full bg-secondary px-3 py-0.5 text-sm">{number}</span>
  ) : null;
}

function Section({
  title,
  empty,
  children,
}: {
  title: string;
  empty: string;
  children: ReactNode[];
}) {
  return (
    <section>
      <h2 className="text-3xl font-bold">
        {title} ({children.length})
      </h2>
      {children.length ? (
        <ul className="mt-4 divide-y border-y">{children}</ul>
      ) : (
        <p className="mt-2 text-muted-foreground">{empty}</p>
      )}
    </section>
  );
}

type Student = AdminData["students"][number];
type Mentor = AdminData["mentors"][number];

export function People({
  data,
  section,
  consent,
}: {
  data: AdminData;
  section: PeopleSection;
  consent: number | undefined;
}) {
  const [search, setSearch] = useState("");
  const found = (row: Student | Mentor) => {
    const guardian = data.guardians.get(row.user_id);
    return matches(search, [
      row.full_name,
      row.email,
      numberOf(row),
      "school_id" in row ? groupName(row.school_id) : "",
      ...row.subjects,
      guardian?.guardian_name,
      guardian?.guardian_email,
    ]);
  };
  const box = (label: string, placeholder = "Name, number, email or subject") => (
    <SearchBox label={label} placeholder={placeholder} value={search} onChange={setSearch} />
  );
  const groupName = (id: string | null) =>
    data.schools.find((school) => school.id === id)?.name ?? site.owner;
  const waiting = data.students.filter(
    (row) => row.consent_status === "pending" && studentReview(row) !== "rejected",
  );
  const approved = data.mentors.filter((row) => row.status === "approved" && !row.suspended);

  if (section === "overview") return <Overview data={data} consent={consent} />;
  if (section === "consent")
    return (
      <div className="grid gap-8">
        {waiting.length ? box("Search students or parents", "Name or email") : null}
        <Section
          title="Waiting for parental consent"
          empty={waiting.length ? "Nobody found." : "Nobody is waiting."}
        >
          {waiting.filter(found).map((student) => (
            <Consent
              key={student.user_id}
              student={student}
              guardian={data.guardians.get(student.user_id)}
            />
          ))}
        </Section>
      </div>
    );
  return section === "students" ? (
    <div className="grid gap-8">
      {box("Search students")}
      <Section title="Students" empty="No students found.">
        {data.students.filter(found).map((student) => (
          <StudentRow
            key={student.user_id}
            student={student}
            group={groupName(student.school_id)}
            mentors={approved.filter((mentor) => {
              const teacher = data.teachers.get(mentor.user_id);
              // Someone already linked stays in the list, so the menu shows them.
              return (
                mentor.user_id === student.mentor_id ||
                !teacher ||
                (teacher.status === "approved" && teacher.school_id === student.school_id)
              );
            })}
          />
        ))}
      </Section>
    </div>
  ) : (
    <div className="grid gap-8">
      {box("Search mentors")}
      <Section title="Mentors" empty="No mentors found.">
        {data.mentors
          .filter(
            // The others are under Applications.
            (row) => (row.status === "approved" || data.teachers.has(row.user_id)) && found(row),
          )
          .map((mentor) => (
            <li
              key={mentor.user_id}
              className="flex flex-wrap items-center justify-between gap-4 py-4"
            >
              <div className="min-w-0">
                <p className="text-lg font-semibold">
                  <Number person={mentor} />
                  {mentor.full_name}
                </p>
                <p className="break-words text-muted-foreground">
                  {mentor.email}. {mentor.subjects.join(", ")}.{" "}
                  {mentor.suspended
                    ? "Paused"
                    : mentor.status === "approved"
                      ? "Approved"
                      : mentor.status === "pending"
                        ? "Waiting for their school"
                        : "Rejected"}
                  {data.teachers.has(mentor.user_id)
                    ? `, teacher at ${data.schools.find(({ id }) => id === data.teachers.get(mentor.user_id)?.school_id)?.name}`
                    : ""}
                  {mentor.reviewed_at ? ` on ${day(mentor.reviewed_at)}` : ""}.
                </p>
                <Application mentor={mentor} />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Suspend person={mentor} />
                <DeleteAccount id={mentor.user_id} name={mentor.full_name}>
                  This removes their account and details. Their students will have no mentor, and
                  classes they were going to teach will be cancelled.
                </DeleteAccount>
              </div>
            </li>
          ))}
      </Section>
    </div>
  );
}

/** The numbers first. Each one opens its own section. */
function Overview({ data, consent }: { data: AdminData; consent: number | undefined }) {
  const messages = useCaseCounts();
  const waiting = signUps(data);
  const cards: { to: AdminSearch; label: string; value: number | undefined }[] = [
    { to: { section: "students" }, label: "Total students", value: data.counts?.total_students },
    { to: { section: "mentors" }, label: "Total mentors", value: data.counts?.total_mentors },
    {
      to: { section: "applications" },
      label: "Students to review",
      value: waiting.students.length,
    },
    {
      to: { section: "applications", show: "mentors" },
      label: "Mentors to review",
      value: waiting.mentors.length,
    },
    {
      to: { section: "applications", show: "schools" },
      label: "Schools to review",
      value: waiting.schools.length,
    },
    { to: { section: "consent" }, label: "Consent waiting", value: consent },
    { to: { section: "messages", show: "new" }, label: "New messages", value: messages?.new },
    {
      to: { section: "messages", show: "in_progress" },
      label: "Messages in progress",
      value: messages?.in_progress,
    },
    {
      to: { section: "messages", show: "resolved" },
      label: "Resolved messages",
      value: messages?.resolved,
    },
  ];
  return (
    <section>
      <h2 className="text-3xl font-bold">Overview</h2>
      <ul className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-3">
        {cards.map(({ to, label, value }) =>
          value === undefined ? null : (
            <li key={label}>
              <Link
                to="/admin"
                search={to}
                resetScroll={false}
                className="block h-full rounded-2xl border bg-tint p-5 hover:border-foreground"
              >
                <span className="block font-semibold">{label}</span>
                <span className="mt-2 block font-display text-3xl font-bold">{value}</span>
              </Link>
            </li>
          ),
        )}
      </ul>
    </section>
  );
}

/** Loads only when it is opened, because each one has a photo. */
function Application({ mentor }: { mentor: Mentor }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        className="min-h-11 font-semibold text-primary underline underline-offset-4"
        onClick={() => setOpen(!open)}
      >
        {open ? "Hide the application" : "See the application"}
        <span className="sr-only"> from {mentor.full_name}</span>
      </button>
      {open ? <MentorDetails mentor={mentor} /> : null}
    </>
  );
}

export function MentorReview({ mentor, student }: { mentor: Mentor; student: boolean }) {
  const { busy, error, run } = useAction();
  const [note, setNote] = useState("");
  const decide = (decision: "approved" | "declined") =>
    void run(() =>
      supabase.rpc("admin_review_mentor", {
        p_mentor_id: mentor.user_id,
        p_decision: decision,
        ...(note.trim() ? { p_note: note } : {}),
      }),
    );
  return (
    <li className="py-6">
      <p className="text-xl font-bold">{mentor.full_name}</p>
      <p className="break-words text-muted-foreground">
        {mentor.email}, applied {day(mentor.created_at)}
      </p>
      {student ? (
        <p className="mt-3 max-w-3xl font-semibold">
          They applied with a student account. If you approve them, it becomes a mentor account and
          their study plan, scores and quiz results are deleted. They agreed to this.
        </p>
      ) : null}
      <MentorDetails mentor={mentor} />
      <label className="mt-4 block max-w-xl font-semibold">
        Note to the applicant, if you reject them (optional)
        <input
          className="mt-2 min-h-12 w-full rounded-xl border-2 border-input bg-background px-4 font-normal"
          maxLength={1000}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
      <div className="mt-4 flex flex-wrap gap-3">
        <Confirm
          quiet={false}
          busy={busy}
          label="Approve"
          title={`Approve ${mentor.full_name}?`}
          onConfirm={() => decide("approved")}
        >
          They may work with students under 18. Approve only if you have checked who they are and
          spoken to a referee.
        </Confirm>
        <Confirm
          busy={busy}
          label="Reject"
          title={`Reject ${mentor.full_name}?`}
          onConfirm={() => decide("declined")}
        >
          They will see that they were not accepted, with your note if you wrote one.
        </Confirm>
      </div>
      <FormError>{error}</FormError>
    </li>
  );
}

function Consent({
  student,
  guardian,
}: {
  student: Student;
  guardian: ReturnType<AdminData["guardians"]["get"]>;
}) {
  const { busy, error, run } = useAction();
  const subject = `Your consent for ${student.preferred_name} to use ${site.name}`;
  const body = `Dear ${guardian?.guardian_name ?? ""},

${student.full_name} has joined ${site.name}, a website run by ${site.owner} that helps students prepare for JAMB, and gave us your name as their parent or guardian.

Because they are under 18, we need your consent before they can:
- use the AI study tutor, which explains school topics
- be linked with a mentor, whom we have checked and approved

You can read how we use information at ${window.location.origin}/privacy

If you agree, please reply "I agree" with your full name and your relationship to ${student.preferred_name}. If you do not agree, or change your mind later, tell us and we will stop.

Thank you.`;
  return (
    <li className="py-6">
      <p className="text-xl font-bold">{student.full_name}</p>
      <p className="break-words text-muted-foreground">
        {student.email}, joined {day(student.created_at)}
      </p>
      {guardian ? (
        <p className="mt-2 break-words">
          Parent or guardian: {guardian.guardian_name},{" "}
          <a
            className={linkClass}
            href={`mailto:${encodeURIComponent(guardian.guardian_email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}
          >
            write to {guardian.guardian_email}
          </a>
        </p>
      ) : (
        <p className="mt-2">No parent or guardian details were found.</p>
      )}
      <div className="mt-4">
        <Confirm
          quiet={false}
          busy={busy}
          label="Record consent"
          title="Have you received their consent?"
          onConfirm={() =>
            void run(() => supabase.rpc("admin_record_consent", { p_student_id: student.user_id }))
          }
        >
          Do this only after the parent or guardian has replied to you. Today’s date and your
          account will be recorded. Keep their reply.
        </Confirm>
      </div>
      <FormError>{error}</FormError>
    </li>
  );
}

function StudentRow({
  student,
  mentors,
  group,
}: {
  student: Student;
  mentors: Mentor[];
  group: string;
}) {
  const { busy, error, run } = useAction();
  const review = studentReview(student);
  const consent = {
    not_required: "18 or over",
    pending: "Consent waiting",
    received: `Consent recorded${student.consent_recorded_at ? ` ${day(student.consent_recorded_at)}` : ""}`,
  }[student.consent_status];
  return (
    <li className="flex flex-wrap items-center justify-between gap-4 py-4">
      <div className="min-w-0 flex-1 basis-72">
        <p className="text-lg font-semibold">
          <Number person={student} />
          {student.full_name}
          {student.suspended ? " (paused)" : ""}
          {review === "pending" ? " (waiting for review)" : ""}
          {review === "rejected" ? " (rejected)" : ""}
        </p>
        <p className="break-words text-muted-foreground">
          {student.email}. {student.subjects.join(", ")}. {consent}. Group: {group}.
        </p>
        <FormError>{error}</FormError>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label={`Mentor for ${student.full_name}`}
          className="min-h-11 max-w-56 rounded-full border-2 border-input bg-background px-3 font-medium disabled:opacity-60"
          disabled={
            busy ||
            student.consent_status === "pending" ||
            student.suspended ||
            review !== "approved"
          }
          value={student.mentor_id ?? ""}
          onChange={(event) => {
            const mentor = event.target.value;
            void run(() =>
              supabase.rpc("admin_link_student", {
                p_student_id: student.user_id,
                ...(mentor ? { p_mentor_id: mentor } : {}),
              }),
            );
          }}
        >
          <option value="">No mentor</option>
          {mentors.map((mentor) => (
            <option key={mentor.user_id} value={mentor.user_id}>
              {mentor.full_name}
            </option>
          ))}
        </select>
        <Suspend person={student} />
        <DeleteAccount id={student.user_id} name={student.full_name}>
          This removes their account, details, study plan, scores and quiz results. They would have
          to sign up again.
        </DeleteAccount>
      </div>
    </li>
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
          className={buttonClass("outline", `${small} disabled:opacity-60`)}
          onClick={() => set(false)}
        >
          Restore
        </button>
      ) : (
        <Confirm
          busy={busy}
          label="Pause"
          title={`Pause ${person.full_name}’s account?`}
          onConfirm={() => set(true)}
        >
          They will not be able to use the tutor or mentoring until you restore it. Use this if a
          parent withdraws consent, or if you are worried about someone’s behaviour.
        </Confirm>
      )}
      <FormError>{error}</FormError>
    </div>
  );
}
