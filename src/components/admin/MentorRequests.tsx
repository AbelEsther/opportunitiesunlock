import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { FormError } from "@/components/account/fields";
import {
  Flag,
  Mailbox,
  PaneBody,
  PaneHead,
  useOpenMail,
  type MailItem,
} from "@/components/site/Mailbox";
import { Loading } from "@/components/study/StudyPage";
import { friendly } from "@/lib/account/details";
import { links, useMentorRequests, type MentorRequest } from "@/lib/account/links";
import { showNumber } from "@/lib/account/number";
import { wat } from "@/lib/live/time";
import { cn } from "@/lib/utils";

import { Ask } from "./Ask";
import { plural } from "./board";
import { matches } from "./SearchBox";

const stages: Record<
  MentorRequest["stage"],
  { text: string; tone: "alert" | "plain"; tab: "check" | "mentor" | "done" }
> = {
  check: { text: "For you to check", tone: "plain", tab: "check" },
  mentor: { text: "With the mentor", tone: "plain", tab: "mentor" },
  accepted: { text: "Accepted", tone: "plain", tab: "done" },
  declined: { text: "Mentor declined", tone: "plain", tab: "done" },
  refused: { text: "Not approved", tone: "alert", tab: "done" },
  cancelled: { text: "Taken back", tone: "plain", tab: "done" },
};
const tabs = { check: "To check", mentor: "With the mentor", done: "Finished", all: "All" };

const who = ({ student, student_number }: MentorRequest) =>
  `${student}${student_number ? ` (${showNumber(student_number)})` : ""}`;

/** A student has asked for a mentor. An administrator of their group checks it, and then the mentor decides. */
export function MentorRequests({ who: id, school = false }: { who: string; school?: boolean }) {
  const query = useMentorRequests(id);
  const [open, setOpen] = useOpenMail();
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<keyof typeof tabs>("check");
  const all = query.data ?? [];
  const chosen = all.find((row) => row.id === open);
  const inTab = (row: MentorRequest, name: keyof typeof tabs) =>
    name === "all" || stages[row.stage].tab === name;
  const shown = all.filter(
    (row) =>
      inTab(row, tab) &&
      matches(search, [who(row), row.mentor, ...row.subjects, ...row.mentor_subjects]),
  );
  return (
    <section aria-labelledby="requests">
      <h3 id="requests" className="sr-only">
        Students asking for a mentor
      </h3>
      <p className="mb-5 mt-2 max-w-3xl">
        {school
          ? "Students in your group who have asked for one of your teachers, by name or with a mentor code. "
          : "Students who have asked for a mentor, by name or with a mentor code. Each school or organisation checks its own. "}
        Approve a request to send it to the mentor, who then accepts or declines it.
      </p>
      {query.isError ? (
        <p className="text-lg">We could not load the requests. Check your connection.</p>
      ) : query.isPending ? (
        <Loading />
      ) : !query.data ? (
        <p className="text-lg">This will open soon.</p>
      ) : (
        <Mailbox
          label="Requests"
          items={shown.map((row): MailItem => {
            const { text, tone } = stages[row.stage];
            return {
              id: row.id,
              name: who(row),
              about: `Asked for ${row.mentor}`,
              preview: row.subjects.join(", "),
              at: row.created_at,
              ...(tab === "check" || tab === "mentor" ? {} : { flag: { text, tone } }),
            };
          })}
          open={open}
          onOpen={setOpen}
          search={{ label: "Search student or mentor", value: search, onChange: setSearch }}
          empty={tab === "check" ? "Nothing to check." : "Nothing here."}
          placeholder="Choose a request to read it here."
          filters={
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show">
              {(Object.keys(tabs) as (keyof typeof tabs)[]).map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={tab === name}
                  className={cn(
                    "min-h-9 whitespace-nowrap rounded-full px-3 text-[0.9375rem] font-semibold",
                    tab === name ? "bg-foreground text-background" : "bg-tint hover:bg-tint-strong",
                  )}
                  onClick={() => setTab(name)}
                >
                  {tabs[name]} ({all.filter((row) => inTab(row, name)).length})
                </button>
              ))}
            </div>
          }
        >
          {chosen ? (
            <Request key={chosen.id} request={chosen} onBack={() => setOpen(null)} />
          ) : null}
        </Mailbox>
      )}
    </section>
  );
}

function Request({ request, onBack }: { request: MentorRequest; onBack: () => void }) {
  const queries = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { stage, mentor, student } = request;
  const decide = async (decision: "approve" | "refuse" | "pending", note = "") => {
    setBusy(true);
    setError("");
    const result = await links.check(request.id, decision, note);
    if (result.error) setError(friendly(result.error));
    // Loaded again after a problem too, because someone else may have answered it.
    await queries.invalidateQueries({ queryKey: ["account", "mentor-requests"] });
    setBusy(false);
  };
  const { text, tone } = stages[stage];
  const full = request.mentor_limit !== null && request.mentor_students >= request.mentor_limit;
  const people = [
    [
      "Student",
      [
        ["Name", who(request)],
        ["Subjects", request.subjects.join(", ")],
        ["Exam year", String(request.exam_year)],
        ["State", request.state],
        [
          "Age",
          request.adult
            ? "18 or over"
            : `Under 18. ${request.consent ? "Parental consent recorded" : "Parental consent not recorded"}`,
        ],
      ],
    ],
    [
      "Mentor",
      [
        ["Name", mentor],
        ["Subjects", request.mentor_subjects.join(", ")],
        [
          "Students now",
          `${request.mentor_students}${request.mentor_limit === null ? "" : ` of the ${request.mentor_limit} they can support`}`,
        ],
      ],
    ],
  ] as const;
  return (
    <>
      <PaneHead
        name={who(request)}
        about={`Asked for ${mentor}`}
        onBack={onBack}
        actions={
          stage === "check" || stage === "mentor" || stage === "refused" ? (
            <>
              {stage === "check" ? null : (
                <Ask
                  label="Move to pending"
                  title="Take back your decision?"
                  busy={busy}
                  onYes={() => void decide("pending")}
                >
                  {stage === "mentor"
                    ? `${mentor} will not see this request until you approve it again.`
                    : "The request will wait for your decision again."}
                </Ask>
              )}
              {stage === "refused" ? null : (
                <Ask
                  label="Reject"
                  title={`Reject ${student}’s request?`}
                  busy={busy}
                  reason
                  onYes={(note) => void decide("refuse", note)}
                >
                  {student} will see that it was not approved, and can ask for someone else.
                  {stage === "check" ? ` ${mentor} is not told.` : ""}
                </Ask>
              )}
              {stage === "mentor" ? null : (
                <Ask
                  cta
                  label="Approve"
                  title={`Send this request to ${mentor}?`}
                  busy={busy}
                  onYes={() => void decide("approve")}
                >
                  {mentor} will see it on their dashboard, and can accept or decline it. They are
                  not linked until then.
                </Ask>
              )}
            </>
          ) : null
        }
      />
      <PaneBody label="Request">
        <FormError>{error}</FormError>
        <p className="flex flex-wrap items-center gap-2">
          <Flag text={text} tone={tone} />
          <span className="text-muted-foreground">Asked {wat(request.created_at)}.</span>
        </p>
        {full && (stage === "check" || stage === "refused") ? (
          <p className="font-semibold">
            {mentor} already has as many students as they said they can support.
          </p>
        ) : null}
        <div className="grid gap-4 @4xl:grid-cols-2">
          {people.map(([title, rows]) => (
            <div key={title} className="rounded-2xl border bg-background p-4 @3xl:p-5">
              <h4 className="mb-3 text-lg font-bold">{title}</h4>
              <dl className="grid gap-3 [&_dd]:break-words [&_dt]:font-semibold">
                {rows.map(([name, value]) => (
                  <div key={name}>
                    <dt>{name}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
        <ol className="grid gap-1 text-muted-foreground">
          {request.passed_at ? (
            <li>
              Approved {wat(request.passed_at)}
              {request.checked_by ? ` by ${request.checked_by}` : ""}, and sent to {mentor}.
            </li>
          ) : null}
          {request.refused_at ? (
            <li>
              Not approved {wat(request.refused_at)}
              {request.checked_by ? ` by ${request.checked_by}` : ""}.
              {request.note ? ` Reason: ${request.note}` : ""}
            </li>
          ) : request.decided_at ? (
            <li>
              {stage === "accepted"
                ? `${mentor} accepted`
                : stage === "declined"
                  ? `${mentor} declined`
                  : "Taken back"}{" "}
              {wat(request.decided_at)}.
            </li>
          ) : null}
        </ol>
      </PaneBody>
    </>
  );
}
