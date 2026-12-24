import { Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { useState, type ReactNode } from "react";

import { useCaseCounts } from "@/components/admin/Cases";
import { Mentors, Students, type Student } from "@/components/admin/PeopleDesk";
import { matches, SearchBox } from "@/components/admin/SearchBox";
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
import { bankSizes } from "@/lib/study/bank-sizes";
import { cn } from "@/lib/utils";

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
    return !result.error;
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
  const found = (row: Student) => {
    const guardian = data.guardians.get(row.user_id);
    return matches(search, [
      row.full_name,
      row.email,
      numberOf(row),
      ...row.subjects,
      guardian?.guardian_name,
      guardian?.guardian_email,
    ]);
  };
  const box = (label: string, placeholder = "Name, number, email or subject") => (
    <SearchBox label={label} placeholder={placeholder} value={search} onChange={setSearch} />
  );
  const waiting = data.students.filter(
    (row) => row.consent_status === "pending" && studentReview(row) !== "rejected",
  );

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
  return section === "students" ? <Students data={data} /> : <Mentors data={data} />;
}

/** The numbers first. Each one opens its own section. */
function Overview({ data, consent }: { data: AdminData; consent: number | undefined }) {
  const messages = useCaseCounts();
  const waiting = signUps(data);
  const cards: { to: AdminSearch; label: string; value: number | undefined }[] = [
    { to: { section: "students" }, label: "Total students", value: data.counts?.total_students },
    { to: { section: "mentors" }, label: "Total mentors", value: data.counts?.total_mentors },
    {
      to: { section: "applications", kind: "student" },
      label: "Students to review",
      value: waiting.students.length,
    },
    {
      to: { section: "applications", kind: "mentor" },
      label: "Mentors to review",
      value: waiting.mentors.length,
    },
    {
      to: { section: "applications", kind: "school" },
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
      <QuestionTotals />
    </section>
  );
}

/** Only administrators see these totals. */
function QuestionTotals() {
  const sizes = Object.entries(bankSizes);
  const show = (count: number) => count.toLocaleString("en-GB");
  return (
    <section aria-labelledby="question-totals" className="mt-10 max-w-xl">
      <h3 id="question-totals" className="text-2xl font-bold">
        Questions in each subject
      </h3>
      <p className="mt-2 text-muted-foreground">
        Practice, tests and quizzes pick from these. Only administrators see the totals.
      </p>
      <dl className="mt-4 divide-y border-y">
        {[
          ...sizes,
          ["All subjects", sizes.reduce((sum, [, count]) => sum + count, 0)] as const,
        ].map(([name, count], index) => (
          <div
            key={name}
            className={cn(
              "flex justify-between gap-4 py-2.5",
              index === sizes.length && "font-bold",
            )}
          >
            <dt>{name}</dt>
            <dd className="font-semibold tabular-nums">{show(count)}</dd>
          </div>
        ))}
      </dl>
    </section>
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
- send messages on the website to people in their own group, which our administrators can read
- play ranked games, where a nickname and scores, never a real name, appear on leaderboards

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
