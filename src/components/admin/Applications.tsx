import { Link, useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";

import { FormError } from "@/components/account/fields";
import { TextArea } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import {
  Flag,
  Mailbox,
  PaneBody,
  PaneHead,
  smallButton,
  useOpenMail,
  type MailItem,
} from "@/components/site/Mailbox";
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
import type { AdminData } from "@/lib/account/admin";
import {
  signUpKinds,
  signUpTabs,
  type SignUpKind,
  type SignUpTab,
} from "@/lib/account/admin-sections";
import { reviewOf, studentReview } from "@/lib/account/review";
import { groupWord } from "@/lib/account/school";
import { rejectSchool, reviewStudent, setPending } from "@/lib/account/sign-ups";
import { wat } from "@/lib/live/time";
import { cn } from "@/lib/utils";

import { DeleteAccount } from "./DeleteAccount";
import { MentorDetails } from "./MentorDetails";
import { useAction } from "./People";
import {
  deleteSchool,
  SchoolFacts,
  useSchoolNews,
  useSchoolSwitch,
  type SchoolNews,
} from "./Schools";
import { matches } from "./SearchBox";

type Student = AdminData["students"][number];
type Mentor = AdminData["mentors"][number];
type School = AdminData["schools"][number];
type Status = "pending" | "approved" | "rejected";

type Row = {
  id: string;
  status: Status;
  name: string;
  email: string;
  at: string;
  decided: string | null;
  note: string | null;
  about: string;
  preview: string;
  paused: boolean;
  find: (string | null | undefined)[];
} & (
  | { kind: "student"; row: Student }
  | { kind: "mentor"; row: Mentor }
  | { kind: "school"; row: School }
);

const statusName = { pending: "Pending", approved: "Approved", rejected: "Rejected", all: "All" };
const kindName = { student: "Students", mentor: "Mentors", school: "Schools and organisations" };

/** Every student, mentor and school in one list. A school decides about its own teachers, so they are not here. */
function rowsOf({ students, mentors, schools, teachers, guardians }: AdminData): Row[] {
  return [
    ...students.map((row): Row => {
      const guardian = guardians.get(row.user_id);
      return {
        kind: "student",
        row,
        id: `s-${row.user_id}`,
        status: studentReview(row),
        name: row.full_name,
        email: row.email,
        at: row.created_at,
        decided: reviewOf(row).reviewed_at ?? null,
        note: reviewOf(row).review_note ?? null,
        about: `Student, ${row.state}`,
        preview: row.subjects.join(", "),
        paused: row.suspended,
        find: [row.state, ...row.subjects, guardian?.guardian_name, guardian?.guardian_email],
      };
    }),
    ...mentors
      .filter(({ user_id }) => !teachers.has(user_id))
      .map((row): Row => ({
        kind: "mentor",
        row,
        id: `m-${row.user_id}`,
        status: row.status === "declined" ? "rejected" : row.status,
        name: row.full_name,
        email: row.email,
        at: row.created_at,
        decided: row.reviewed_at,
        note: row.review_note,
        about: "Mentor",
        preview: row.subjects.join(", "),
        paused: row.suspended,
        find: row.subjects,
      })),
    ...schools.map((row): Row => ({
      kind: "school",
      row,
      id: `g-${row.id}`,
      status:
        row.status === "pending"
          ? reviewOf(row).rejected_at
            ? "rejected"
            : "pending"
          : "approved",
      name: row.name,
      email: row.email,
      at: row.created_at,
      decided: reviewOf(row).rejected_at ?? null,
      note: reviewOf(row).review_note ?? null,
      about: `${groupWord(row) === "organisation" ? "Organisation" : "School"}, ${row.town}, ${row.state}`,
      preview: `${row.contact_name}, ${row.contact_role}`,
      paused: row.status === "paused" || row.suspended,
      find: [row.town, row.state, row.contact_name, row.phone],
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));
}

const itemOf = (row: Row, tab: SignUpTab): MailItem => ({
  id: row.id,
  name: row.name,
  about: row.about,
  preview: row.preview,
  at: row.at,
  ...(row.paused
    ? { flag: { text: "Paused", tone: "plain" as const } }
    : tab === "all"
      ? {
          flag: {
            text: statusName[row.status],
            tone: row.status === "rejected" ? ("alert" as const) : ("plain" as const),
          },
        }
      : {}),
});

/** One place to approve or reject every student, mentor and school, and to change that later. */
export function Applications({
  data,
  tab,
  kind,
}: {
  data: AdminData;
  tab: SignUpTab;
  kind: SignUpKind | undefined;
}) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useOpenMail();
  const news = useSchoolNews(data);
  const all = rowsOf(data);
  const chosen = all.find(({ id }) => id === open);
  const ofKind = all.filter((row) => !kind || row.kind === kind);
  const shown = ofKind.filter(
    (row) =>
      (tab === "all" || row.status === tab) && matches(search, [row.name, row.email, ...row.find]),
  );
  const to = (show: SignUpTab, next: SignUpKind | undefined) => ({
    section: "applications" as const,
    ...(show === "pending" ? {} : { show }),
    ...(next ? { kind: next } : {}),
  });
  const pill = (on: boolean) =>
    cn(
      "inline-flex min-h-9 items-center whitespace-nowrap rounded-full px-3 text-[0.9375rem] font-semibold",
      on ? "bg-foreground text-background" : "bg-tint hover:bg-tint-strong",
    );
  const back = () => setOpen(null);
  return (
    <section aria-labelledby="applications">
      <h2 id="applications" className="text-3xl font-bold">
        Applications
      </h2>
      <p className="mb-5 mt-2 max-w-3xl">
        Approve or reject everyone who signs up. You can change a decision later. They see it when
        they log in: we do not email them. A school approves its own teachers.
      </p>
      <Mailbox
        // Another list starts again from the top.
        key={`${tab}-${kind ?? ""}`}
        label="Applications"
        items={shown.map((row) => itemOf(row, tab))}
        open={open}
        onOpen={setOpen}
        search={{ label: "Search name, email or state", value: search, onChange: setSearch }}
        empty={tab === "pending" ? "Nobody is waiting." : "Nobody here."}
        placeholder="Choose an application to read it here."
        filters={
          <>
            <nav className="flex flex-wrap gap-1.5" aria-label="Status">
              {signUpTabs.map((name) => (
                <Link
                  key={name}
                  to="/admin"
                  search={to(name, kind)}
                  resetScroll={false}
                  aria-current={tab === name ? "page" : undefined}
                  className={pill(tab === name)}
                >
                  {statusName[name]} (
                  {name === "all"
                    ? ofKind.length
                    : ofKind.filter(({ status }) => status === name).length}
                  )
                </Link>
              ))}
            </nav>
            <select
              aria-label="Kind of application"
              className="min-h-11 w-full rounded-full border bg-background px-4"
              value={kind ?? ""}
              onChange={(event) =>
                void navigate({
                  to: "/admin",
                  search: to(
                    tab,
                    signUpKinds.find((name) => name === event.target.value),
                  ),
                  resetScroll: false,
                })
              }
            >
              <option value="">Students, mentors and schools</option>
              {signUpKinds.map((name) => (
                <option key={name} value={name}>
                  {kindName[name]}
                </option>
              ))}
            </select>
          </>
        }
      >
        {!chosen ? null : chosen.kind === "school" ? (
          <SchoolPane
            key={`${chosen.id}-${chosen.status}`}
            item={chosen}
            school={chosen.row}
            news={news(chosen.row)}
            onBack={back}
          />
        ) : (
          <PersonPane
            key={chosen.id}
            item={chosen}
            alsoStudent={
              chosen.kind === "mentor" &&
              data.students.some(({ user_id }) => user_id === chosen.row.user_id)
            }
            guardian={data.guardians.get(chosen.row.user_id)}
            onBack={back}
          />
        )}
      </Mailbox>
    </section>
  );
}

/** The three decisions. Only the two that would change something are shown. */
function Decide({
  item,
  busy,
  ready = true,
  approve,
  reject,
  pending,
  onApprove,
  onReject,
  onPending,
}: {
  item: Row;
  busy: boolean;
  ready?: boolean;
  approve: ReactNode;
  reject: string;
  pending: string;
  onApprove: () => void;
  onReject: (note: string) => void;
  onPending: () => void;
}) {
  return (
    <>
      {item.status === "pending" ? null : (
        <Ask
          label="Move to pending"
          title={`Move ${item.name} back to pending?`}
          busy={busy}
          onYes={onPending}
        >
          {pending}
        </Ask>
      )}
      {item.status === "rejected" ? null : (
        <Ask label="Reject" title={`Reject ${item.name}?`} busy={busy} reason onYes={onReject}>
          {reject}
        </Ask>
      )}
      {item.status === "approved" ? null : (
        <Ask
          cta
          label="Approve"
          title={`Approve ${item.name}?`}
          busy={busy || !ready}
          onYes={onApprove}
        >
          {approve}
        </Ask>
      )}
    </>
  );
}

function Ask({
  label,
  title,
  children,
  busy,
  cta = false,
  reason = false,
  onYes,
}: {
  label: string;
  title: string;
  children: ReactNode;
  busy: boolean;
  cta?: boolean;
  /** Also asks for a reason, which the person sees. */
  reason?: boolean;
  onYes: (note: string) => void;
}) {
  const [note, setNote] = useState("");
  return (
    <AlertDialog>
      <AlertDialogTrigger
        disabled={busy}
        className={smallButton(cta ? "cta" : "outline", "disabled:opacity-60")}
      >
        {label}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="break-words">{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-base">{children}</AlertDialogDescription>
        </AlertDialogHeader>
        {reason ? (
          <TextArea
            label="Reason (optional)"
            hint="They will see it."
            maxLength={1000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel className={buttonClass("outline", "mt-0")}>Cancel</AlertDialogCancel>
          <AlertDialogAction className={buttonClass("cta")} onClick={() => onYes(note)}>
            {label}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Where it stands now, and why. */
function Standing({ item, error }: { item: Row; error: string }) {
  return (
    <div className="grid gap-2">
      <FormError>{error}</FormError>
      <p className="flex flex-wrap items-center gap-2">
        <Flag
          text={statusName[item.status]}
          tone={item.status === "rejected" ? "alert" : "plain"}
        />
        {item.paused ? <Flag text="Paused" tone="plain" /> : null}
        <span className="text-muted-foreground">
          {item.kind === "mentor" ? "Applied" : "Joined"} {wat(item.at)}.
          {item.decided && item.status !== "pending"
            ? ` ${statusName[item.status]} ${wat(item.decided)}.`
            : ""}
        </span>
      </p>
      {item.note ? (
        <p className="whitespace-pre-line break-words">
          <strong>Your reason:</strong> {item.note}
        </p>
      ) : null}
    </div>
  );
}

const card = "rounded-2xl border bg-background p-4 @3xl:p-5";

function PersonPane({
  item,
  alsoStudent,
  guardian,
  onBack,
}: {
  item: Exclude<Row, { kind: "school" }>;
  /** A mentor applicant who still has a student account. */
  alsoStudent: boolean;
  guardian: ReturnType<AdminData["guardians"]["get"]>;
  onBack: () => void;
}) {
  const { busy, error, run } = useAction();
  const id = item.row.user_id;
  const student = item.kind === "student";
  const review = (p_decision: "approved" | "declined", note = "") =>
    supabase.rpc("admin_review_mentor", {
      p_mentor_id: id,
      p_decision,
      ...(note.trim() ? { p_note: note } : {}),
    });
  return (
    <>
      <PaneHead
        name={item.name}
        about={`${student ? "Student" : "Mentor"} · ${item.email}`}
        onBack={onBack}
        actions={
          <Decide
            item={item}
            busy={busy}
            approve={
              student ? (
                "They will be able to use live classes, live quizzes and games with others, and have a mentor or school."
              ) : (
                <>
                  They may work with students under 18. Approve only if you have checked who they
                  are and spoken to a referee.
                  {alsoStudent
                    ? " Their student account becomes a mentor account, and their study work is deleted."
                    : ""}
                </>
              )
            }
            reject={
              student
                ? `They will see that their account was not approved. They can still practise.${item.status === "approved" ? " They lose their link with a mentor and school, and approving them again does not bring it back." : ""}`
                : `They will see that they were not accepted.${item.status === "approved" ? " Their students will have no mentor, and approving them again does not bring those links back." : ""}`
            }
            pending={
              student
                ? "They can still practise, but nothing that needs approval works until you decide. Any link with a mentor or school is kept."
                : "They cannot mentor or teach until you decide. Any links with students are kept."
            }
            onApprove={() =>
              void run(() => (student ? reviewStudent(id, true) : review("approved")))
            }
            onReject={(note) =>
              void run(() => (student ? reviewStudent(id, false, note) : review("declined", note)))
            }
            onPending={() => void run(() => setPending(item.kind, id))}
          />
        }
      />
      <PaneBody label="Application">
        <Standing item={item} error={error} />
        {alsoStudent && item.status !== "approved" ? (
          <p className="font-semibold">
            They applied with a student account. If you approve them, it becomes a mentor account
            and their study plan, scores and quiz results are deleted. They agreed to this.
          </p>
        ) : null}
        <div className={card}>
          {item.kind === "student" ? (
            <StudentFacts student={item.row} guardian={guardian} />
          ) : (
            <div className="-mt-4">
              <MentorDetails mentor={item.row} />
            </div>
          )}
        </div>
        {alsoStudent ? null : (
          <DeleteAccount id={id} name={item.name}>
            {student
              ? "This removes their account, details, study plan, scores and quiz results. They would have to sign up again."
              : "This removes their account and details. Their students will have no mentor, and classes they were going to teach will be cancelled. They would have to apply again."}
          </DeleteAccount>
        )}
      </PaneBody>
    </>
  );
}

function StudentFacts({
  student,
  guardian,
}: {
  student: Student;
  guardian: ReturnType<AdminData["guardians"]["get"]>;
}) {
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
  ];
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 [&_dd]:break-words [&_dt]:font-semibold">
      {rows.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function SchoolPane({
  item,
  school,
  news,
  onBack,
}: {
  item: Row;
  school: School;
  news: SchoolNews;
  onBack: () => void;
}) {
  const { busy, error, run, ready, save, form } = useSchoolSwitch(school, news);
  return (
    <>
      <PaneHead
        name={item.name}
        about={item.about}
        onBack={onBack}
        actions={
          <Decide
            item={item}
            busy={busy}
            ready={ready}
            approve="Do this once you have confirmed the person and agreed a price. They will get their codes for teachers and students."
            reject={`They will see that it was not approved.${item.status === "approved" ? " Its admins and teachers will not be able to see its students." : ""}`}
            pending={
              item.status === "approved"
                ? "Its admins and teachers will not be able to see its students until you approve it again. Everyone stays linked."
                : "It will wait for your decision again."
            }
            onApprove={() => save("active")}
            onReject={(note) => void run(() => rejectSchool(school.id, note))}
            onPending={() => void run(() => setPending("school", school.id))}
          />
        }
      />
      <PaneBody label="Application">
        <Standing item={item} error={error} />
        <div className={card}>
          <SchoolFacts school={school} news={news} />
        </div>
        {item.status === "approved" ? (
          <p>
            <Link
              to="/admin"
              search={{ section: "schools" }}
              className="font-semibold text-primary underline underline-offset-4"
            >
              Change its limits, or pause it
            </Link>{" "}
            under Schools and organisations.
          </p>
        ) : (
          <div className={card}>
            <h4 className="mb-3 text-lg font-bold">Before you approve</h4>
            {form}
          </div>
        )}
        <DeleteAccount id={school.owner_id} name={school.name}>
          {deleteSchool}
        </DeleteAccount>
      </PaneBody>
    </>
  );
}
