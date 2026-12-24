import { useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useState } from "react";

import { FormError } from "@/components/account/fields";
import { Tick } from "@/components/live/parts";
import {
  Flag,
  Mailbox,
  PaneBody,
  PaneHead,
  smallButton,
  useOpenMail,
  type MailItem,
} from "@/components/site/Mailbox";
import { Loading } from "@/components/study/StudyPage";
import { friendly } from "@/lib/account/details";
import { change } from "@/lib/account/groups";
import { toCheck, useMentorRequests } from "@/lib/account/links";
import {
  ASKS,
  period,
  useFreeStudents,
  useGroupAsks,
  when,
  type GroupAsk,
} from "@/lib/account/mentor-asks";
import { isMissing } from "@/lib/live/api";
import { wat } from "@/lib/live/time";
import { cn } from "@/lib/utils";

import { Ask } from "./Ask";
import { plural } from "./board";
import { Card, Facts } from "./Choose";
import { MentorRequests } from "./MentorRequests";
import { matches, SearchBox } from "./SearchBox";

/** Everything between students and mentors that an administrator of their group decides. */
export function RequestsDesk({ who, school = false }: { who: string; school?: boolean }) {
  const [, setOpen] = useOpenMail();
  const asks = useGroupAsks(who);
  const fromStudents = toCheck(useMentorRequests(who).data);
  const fromMentors = asks.data?.filter(({ status }) => status === "pending").length ?? 0;
  const [chosen, setChosen] = useState<"students" | "mentors" | null>(null);
  // Opens where something is waiting.
  const side = chosen ?? (fromMentors && !fromStudents ? "mentors" : "students");
  return (
    <section aria-labelledby="desk">
      <h2 id="desk" className="text-3xl font-bold">
        Mentor requests
      </h2>
      <div className="mb-5 mt-4 flex flex-wrap gap-2" role="group" aria-label="Requests from">
        {(
          [
            ["students", "From students", fromStudents],
            ["mentors", "From mentors", fromMentors],
          ] as const
        ).map(([name, label, count]) => (
          <button
            key={name}
            type="button"
            aria-pressed={side === name}
            className={cn(
              "min-h-11 rounded-full border-2 border-foreground px-4 font-semibold",
              side === name ? "bg-foreground text-background" : "hover:bg-secondary",
            )}
            onClick={() => {
              setChosen(name);
              setOpen(null);
            }}
          >
            {label}
            {count ? ` (${count})` : ""}
          </button>
        ))}
      </div>
      {side === "students" ? (
        <MentorRequests who={who} school={school} />
      ) : (
        <FromMentors who={who} query={asks} />
      )}
    </section>
  );
}

const states: Record<GroupAsk["status"], string> = {
  pending: "Pending",
  approved: "Accepted",
  declined: "Rejected",
  cancelled: "Taken back",
  done: "Filled",
  over: "Ended",
};
/** An offer that still has places counts as open. */
const isOpen = (ask: GroupAsk) =>
  ask.status === "pending" || (ask.kind === "places" && ask.status === "approved");

function FromMentors({ who, query }: { who: string; query: ReturnType<typeof useGroupAsks> }) {
  const [open, setOpen] = useOpenMail();
  const [search, setSearch] = useState("");
  const [only, setOnly] = useState<"open" | "all">("open");
  if (query.isError)
    return (
      <p className="text-lg">
        {isMissing(query.error)
          ? "This will open soon."
          : "We could not load the requests. Check your connection."}
      </p>
    );
  if (!query.data) return <Loading />;
  const chosen = query.data.find(({ id }) => id === open);
  const shown = query.data.filter(
    (ask) =>
      (only === "all" || isOpen(ask)) &&
      matches(search, [ask.mentor, ask.student?.name, ...ask.mentor_subjects]),
  );
  return (
    <>
      <p className="mb-5 max-w-3xl">
        Mentors asking for a student they know, or offering to take more students. Nobody shows on a
        mentor’s page until you accept.
      </p>
      <Mailbox
        label="Requests from mentors"
        items={shown.map((ask): MailItem => ({
          id: ask.id,
          name: ask.mentor,
          about:
            ask.kind === "student"
              ? `Asks for ${ask.student?.name}`
              : `Offers ${plural(ask.places ?? 0, "place")}`,
          preview:
            ask.kind === "student" ? (ask.note ?? "No note") : `${ask.given.length} given so far`,
          at: ask.created_at,
          flag: { text: states[ask.status], tone: ask.status === "pending" ? "alert" : "plain" },
        }))}
        open={open}
        onOpen={setOpen}
        search={{ label: "Search mentor or student", value: search, onChange: setSearch }}
        empty={only === "open" ? "Nothing to answer." : "Nothing here."}
        placeholder="Choose a request to read it here."
        filters={
          <select
            aria-label="Show"
            className="min-h-11 w-full rounded-full border bg-background px-4"
            value={only}
            onChange={(event) => setOnly(event.target.value as typeof only)}
          >
            <option value="open">Open requests</option>
            <option value="all">All requests</option>
          </select>
        }
      >
        {chosen ? (
          <Pane key={chosen.id} ask={chosen} who={who} onBack={() => setOpen(null)} />
        ) : null}
      </Mailbox>
    </>
  );
}

/** The answer the request has now, in the same row as the two it can change to. */
const Now = ({ children }: { children: string }) => (
  <span className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-foreground px-3 text-[0.9375rem] font-semibold text-background sm:px-4">
    <Check className="size-4" aria-hidden="true" />
    <span className="sr-only">Now: </span>
    {children}
  </span>
);

function Pane({ ask, who, onBack }: { ask: GroupAsk; who: string; onBack: () => void }) {
  const queries = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const send = async (name: string, args: Record<string, unknown>) => {
    setBusy(true);
    setError("");
    const result = await change(name, { p_id: ask.id, ...args });
    if (result.error) setError(friendly(result.error));
    await Promise.all([
      queries.invalidateQueries({ queryKey: ASKS }),
      queries.invalidateQueries({ queryKey: ["admin"] }),
      queries.invalidateQueries({ queryKey: ["account", "school"] }),
    ]);
    setBusy(false);
    return !result.error;
  };
  const decide = (p_decision: string, note = "") =>
    void send("decide_mentor_ask", { p_decision, ...(note.trim() ? { p_note: note } : {}) });
  const { student } = ask;
  // A student who has been given, a filled offer and a request the mentor took back are final.
  const canDecide = ask.status === "declined" || isOpen(ask);
  const now = student?.mentor;
  return (
    <>
      <PaneHead
        name={ask.mentor}
        about={ask.mentor_subjects.join(", ")}
        onBack={onBack}
        actions={
          canDecide ? (
            <>
              {ask.status === "approved" ? (
                <Now>Accepted</Now>
              ) : (
                <Ask
                  label="Accept"
                  title={
                    ask.kind === "student"
                      ? `Give ${student?.name} to ${ask.mentor}?`
                      : `Accept this offer from ${ask.mentor}?`
                  }
                  busy={busy}
                  onYes={() => decide("approve")}
                >
                  {ask.kind === "student"
                    ? `${ask.mentor} is asked to confirm, and then sees this student and their scores.${
                        now ? ` From then, ${now} is no longer their mentor.` : ""
                      }`
                    : `${ask.mentor} will be told. Then choose their students in the list below.`}
                </Ask>
              )}
              {ask.status === "pending" ? (
                <Now>Pending</Now>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  className={smallButton("outline", "disabled:opacity-60")}
                  onClick={() => decide("pending")}
                >
                  Pending
                </button>
              )}
              {ask.status === "declined" ? (
                <Now>Rejected</Now>
              ) : (
                <Ask
                  label="Reject"
                  title="Reject this request?"
                  busy={busy}
                  reason
                  onYes={(note) => decide("decline", note)}
                >
                  {ask.mentor} will see that it was not approved.
                  {ask.given.length ? " The students already given to them stay with them." : ""}
                </Ask>
              )}
            </>
          ) : null
        }
      />
      <PaneBody label="Request">
        <FormError>{error}</FormError>
        <p className="flex flex-wrap items-center gap-2">
          <Flag text={states[ask.status]} tone="plain" />
          <span className="text-muted-foreground">Asked {wat(ask.created_at)}.</span>
        </p>
        {ask.kind === "student" && student ? (
          <Card title={`Asks for ${student.name}`}>
            <Facts
              rows={[
                ["Subjects", student.subjects?.join(", ")],
                ["Exam year", String(student.exam_year)],
                ["Mentor now", student.mentor ?? "None"],
                ["Consent", student.consent ? "Not needed or recorded" : "Not recorded yet"],
              ]}
            />
          </Card>
        ) : (
          <Card title={`Offers ${plural(ask.places ?? 0, "place")}`}>
            <Facts
              rows={[
                ["Period", period(ask)],
                ["Free", when(ask)],
                ["Given so far", ask.given.length ? ask.given.join(", ") : "Nobody yet"],
              ]}
            />
          </Card>
        )}
        {ask.note ? (
          <Card title="Note">
            <p className="whitespace-pre-line break-words">{ask.note}</p>
          </Card>
        ) : null}
        {ask.kind === "places" && isOpen(ask) ? (
          <Give
            ask={ask}
            who={who}
            busy={busy}
            onGive={(p_students) => send("give_for_ask", { p_students })}
          />
        ) : null}
        <p className="text-muted-foreground">
          {ask.mentor} has {plural(ask.mentor_students, "student")} now
          {ask.mentor_limit === null
            ? ""
            : `, and said in their application that they can support ${ask.mentor_limit}`}
          .{ask.reason ? ` Reason you gave: ${ask.reason}` : ""}
        </p>
      </PaneBody>
    </>
  );
}

/** Students without a mentor. The ones who share a subject with the mentor come first. */
function Give({
  ask,
  who,
  busy,
  onGive,
}: {
  ask: GroupAsk;
  who: string;
  busy: boolean;
  onGive: (ids: string[]) => Promise<boolean>;
}) {
  const query = useFreeStudents(who);
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const left = (ask.places ?? 0) - ask.given.length;
  const shared = (subjects: string[]) =>
    subjects.filter((name) => ask.mentor_subjects.includes(name)).length;
  const rows = (query.data ?? [])
    .filter((row) => matches(search, [row.name, ...row.subjects]))
    .sort((a, b) => shared(b.subjects) - shared(a.subjects));
  return (
    <Card title={`Choose students (${plural(left, "place")} left)`}>
      {query.isError ? (
        <p>We could not load the students.</p>
      ) : !query.data ? (
        <Loading />
      ) : !query.data.length ? (
        <p>
          Every student in your group who can have a mentor has one, or is waiting for a mentor’s
          answer.
        </p>
      ) : (
        <div className="grid gap-4">
          {query.data.length > 6 ? (
            <SearchBox
              label="Search students"
              placeholder="Name, number or subject"
              value={search}
              onChange={setSearch}
            />
          ) : null}
          <ul className="grid max-h-80 gap-1 overflow-y-auto rounded-xl border px-3 py-2">
            {rows.map((row) => (
              <li key={row.id}>
                <Tick
                  label={row.name}
                  hint={`${row.subjects.join(", ")}. Exam year ${row.exam_year}.`}
                  checked={picked.includes(row.id)}
                  disabled={busy || (!picked.includes(row.id) && picked.length >= left)}
                  onChange={(event) =>
                    setPicked(
                      event.target.checked
                        ? [...picked, row.id]
                        : picked.filter((id) => id !== row.id),
                    )
                  }
                />
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={busy || !picked.length}
            className={smallButton("cta", "justify-self-start disabled:opacity-60")}
            onClick={() =>
              void onGive(picked).then((done) => {
                if (done) setPicked([]);
              })
            }
          >
            Give {picked.length ? plural(picked.length, "student") : "students"} to this mentor
          </button>
        </div>
      )}
    </Card>
  );
}
