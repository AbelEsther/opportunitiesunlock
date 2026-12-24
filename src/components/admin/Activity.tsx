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
import type { LogTab } from "@/lib/account/admin-sections";
import { friendly } from "@/lib/account/details";
import { change } from "@/lib/account/groups";
import {
  LOG_REQUESTS,
  logPeople,
  readRequestLines,
  useLogRequests,
  type LogRequest,
} from "@/lib/account/log";
import { readActivity } from "@/lib/account/security";
import { isMissing } from "@/lib/live/api";
import { wat, watDay } from "@/lib/live/time";

import { Ask } from "./Ask";
import { Tabs } from "./board";
import { LogLines } from "./LogLines";
import { matches } from "./SearchBox";

export function Activity({ tab, who }: { tab: LogTab; who: string }) {
  const [by, setBy] = useState<keyof typeof logPeople | "">("");
  const requests = useLogRequests(who);
  const waiting = requests.data?.filter(({ decided_at }) => !decided_at).length ?? 0;
  return (
    <section aria-labelledby="activity">
      <h2 id="activity" className="text-3xl font-bold">
        Activity log
      </h2>
      <p className="mb-5 mt-2 max-w-3xl">
        {tab === "log"
          ? "Important changes made by everyone: administrators, schools, organisations, mentors and students. Nobody can change or delete a line. Students and mentors are shown by number."
          : "Schools and organisations that have asked to see the activity in their own group. If you approve, they can read it for 30 days."}
      </p>
      <div className="mb-6">
        <Tabs
          section="activity"
          tab={tab}
          tabs={[
            ["log", "Everyone’s activity"],
            ["requests", `Requests for logs${waiting ? ` (${waiting})` : ""}`],
          ]}
        />
      </div>
      {tab === "requests" ? (
        <Requests query={requests} />
      ) : (
        <LogLines
          key={by}
          name={["admin", "activity", by]}
          read={(before) => readActivity(before, by)}
          filter={
            <label className="block font-semibold">
              Show
              <select
                className="mt-2 block min-h-12 max-w-full rounded-full border-2 border-input bg-background px-4 font-normal"
                value={by}
                onChange={(event) => setBy(event.target.value as typeof by)}
              >
                <option value="">Everyone</option>
                {Object.entries(logPeople).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          }
        />
      )}
    </section>
  );
}

export const requestState = ({ decided_at, open, approved }: LogRequest) =>
  !decided_at
    ? "Waiting for an answer"
    : open
      ? "Open to read"
      : approved
        ? "Time has run out"
        : "Not approved";
const daysOf = ({ from_day, to_day }: LogRequest) =>
  from_day === to_day
    ? watDay(`${from_day}T12:00:00Z`)
    : `${watDay(`${from_day}T12:00:00Z`)} to ${watDay(`${to_day}T12:00:00Z`)}`;
export { daysOf as requestDays };

function Requests({ query }: { query: ReturnType<typeof useLogRequests> }) {
  const [open, setOpen] = useOpenMail();
  const [search, setSearch] = useState("");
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
  return (
    <Mailbox
      label="Requests"
      items={query.data
        .filter((row) => matches(search, [row.school, row.reason, row.asked_email]))
        .map((row): MailItem => ({
          id: row.id,
          name: row.school,
          about: requestState(row),
          preview: row.reason,
          at: row.created_at,
          ...(row.decided_at ? {} : { unread: 1 }),
        }))}
      open={open}
      onOpen={setOpen}
      search={{ label: "Search requests", value: search, onChange: setSearch }}
      empty="No school or organisation has asked."
      placeholder="Choose a request to read it here."
    >
      {chosen ? <Request key={chosen.id} request={chosen} onBack={() => setOpen(null)} /> : null}
    </Mailbox>
  );
}

function Request({ request, onBack }: { request: LogRequest; onBack: () => void }) {
  const queries = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const decide = async (p_approve: boolean, note = "") => {
    setBusy(true);
    setError("");
    const result = await change("decide_log_request", {
      p_id: request.id,
      p_approve,
      ...(note.trim() ? { p_note: note } : {}),
    });
    if (result.error) setError(friendly(result.error));
    await queries.invalidateQueries({ queryKey: LOG_REQUESTS });
    setBusy(false);
  };
  return (
    <>
      <PaneHead
        name={request.school}
        about={request.asked_email}
        onBack={onBack}
        actions={
          <>
            {request.decided_at && !request.approved ? null : (
              <Ask
                label={request.open ? "Close it" : "Reject"}
                title={
                  request.open
                    ? `Close the log for ${request.school}?`
                    : `Reject the request from ${request.school}?`
                }
                busy={busy}
                reason
                onYes={(note) => void decide(false, note)}
              >
                {request.open
                  ? "They will not be able to read it any more."
                  : "They will be told that it was not approved."}
              </Ask>
            )}
            {request.open ? null : (
              <Ask
                cta
                label="Approve"
                title={`Share this with ${request.school}?`}
                busy={busy}
                onYes={() => void decide(true)}
              >
                Their admins can read the lines below for 30 days. Check them first.
              </Ask>
            )}
          </>
        }
      />
      <PaneBody label="Request">
        <FormError>{error}</FormError>
        <p className="flex flex-wrap items-center gap-2">
          <Flag text={requestState(request)} tone="plain" />
          <span className="text-muted-foreground">Asked {wat(request.created_at)}.</span>
        </p>
        <div className="rounded-2xl border bg-background p-4 @3xl:p-5">
          <p className="font-semibold">{daysOf(request)}</p>
          <p className="mt-1 whitespace-pre-line break-words">{request.reason}</p>
        </div>
        {request.decided_at ? (
          <p className="text-muted-foreground">
            {request.approved ? "Approved" : "Not approved"} {wat(request.decided_at)}
            {request.decided_email ? ` by ${request.decided_email}` : ""}.
            {request.open && request.expires_at ? ` Open until ${wat(request.expires_at)}.` : ""}
            {request.note ? ` Reason: ${request.note}` : ""}
          </p>
        ) : null}
        <div className="rounded-2xl border bg-background p-4 @3xl:p-5">
          <h4 className="text-lg font-bold">What they will see</h4>
          <p className="mb-4 mt-1 text-muted-foreground">
            Only their own group. Messages, safety concerns and paused accounts are left out, and
            our administrators are not named.
          </p>
          <LogLines
            name={["admin", "log-request", request.id]}
            read={(before) => readRequestLines(request.id, before)}
          />
        </div>
      </PaneBody>
    </>
  );
}
