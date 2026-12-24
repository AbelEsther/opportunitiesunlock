import { useInfiniteQuery } from "@tanstack/react-query";
import { useState } from "react";

import { buttonClass } from "@/components/site/buttons";
import { readActivity, useAdminAccess, type LogLine } from "@/lib/account/security";
import { wat } from "@/lib/live/time";

import { BoardState } from "./board";
import { matches, SearchBox } from "./SearchBox";

/** What was done, in plain words. The lines are written by the database and nobody can change them. */
const actions: Record<string, string> = {
  super_admin_set: "Became the first Super Admin",
  ownership_offered: "Offered Super Admin to",
  ownership_cancelled: "Cancelled the Super Admin offer to",
  ownership_moved: "Became the Super Admin",
  invite_sent: "Invited as an administrator:",
  invite_approved: "Approved the invitation to",
  invite_rejected: "Turned down the invitation to",
  invite_cancelled: "Cancelled the invitation to",
  invite_accepted: "Accepted the invitation to be an administrator:",
  role: "Type of account changed:",
  account: "Paused or restored",
  account_deleted: "Deleted the account of",
  account_delete_failed: "Could not delete the account of",
  students_exported: "Exported all students",
  safeguarding_opened: "Opened a safeguarding report",
  chat_read: "Read",
  game_player: "Leaderboard name of",
  game_score: "Game score of",
  game_paused: "Game:",
  mentor_request: "Checked a mentor request:",
  message: "Changed a message",
  live_report: "Changed a report from a class or quiz",
  reply: "Answered a message",
  student: "Changed",
  mentor: "Changed",
  school: "Changed",
  class: "Class:",
  quiz: "Quiz:",
};
const names: Record<string, string> = {
  review_status: "review",
  consent_status: "parental consent",
  mentor_id: "mentor",
  school_id: "school",
  status: "status",
  student_limit: "students allowed",
  teacher_limit: "teachers allowed",
  rejected_at: "rejected",
  suspended: "paused",
  hidden: "hidden",
  score: "counts",
  paused: "paused",
  starts_at: "start",
  cancelled: "cancelled",
  role: "account",
  invited_by: "invited by",
  approved_by: "approved by",
  from: "from",
  students: "students",
};
const show = (value: unknown) =>
  value === null || value === undefined
    ? "none"
    : value === true
      ? "yes"
      : value === false
        ? "no"
        : typeof value === "string" && /^\d{4}-\d\d-\d\dT/.test(value)
          ? wat(value)
          : String(value).replaceAll("_", " ");
const detail = ([key, value]: [string, unknown]) =>
  key === "added"
    ? "added"
    : Array.isArray(value)
      ? `${names[key] ?? key} from ${show(value[0])} to ${show(value[1])}`
      : `${names[key] ?? key} ${show(value)}`;
const lineText = ({ action, target, details }: LogLine) =>
  [
    [actions[action] ?? action, target].filter(Boolean).join(" "),
    Object.entries(details).map(detail).join(", "),
  ]
    .filter(Boolean)
    .join(". ");

export function Activity() {
  const access = useAdminAccess().data;
  const [search, setSearch] = useState("");
  const query = useInfiniteQuery({
    queryKey: ["admin", "activity"],
    enabled: Boolean(access),
    retry: false,
    initialPageParam: null as number | null,
    queryFn: ({ pageParam }) => readActivity(pageParam),
    getNextPageParam: (page) => (page.length === 100 ? (page.at(-1)?.id ?? null) : null),
  });
  const lines = (query.data?.pages.flat() ?? []).filter((line) =>
    matches(search, [lineText(line), line.actor_email]),
  );
  return (
    <section aria-labelledby="activity">
      <h2 id="activity" className="text-3xl font-bold">
        Activity log
      </h2>
      <p className="mb-6 mt-2 max-w-2xl text-lg">
        {access?.super
          ? "What every administrator has done."
          : "What you have done as an administrator. The Super Admin can see everyone’s."}{" "}
        Nobody can change or delete it. It shows students and mentors by number.
      </p>
      {access === null ? (
        <p className="text-lg">
          This is not switched on yet. Ask Lovable to apply docs/database/super-admin.sql.
        </p>
      ) : !query.data ? (
        <BoardState query={query} />
      ) : (
        <>
          <SearchBox
            label="Search the lines shown"
            placeholder="Words, number or email"
            value={search}
            onChange={setSearch}
          />
          {lines.length ? (
            <ol className="mt-6 max-w-3xl divide-y border-y">
              {lines.map((line) => (
                <li key={line.id} className="py-3">
                  <p className="break-words">{lineText(line)}</p>
                  <p className="break-words text-sm text-muted-foreground">
                    {wat(line.at)}, {line.actor_email ?? "outside the website"}
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-6 text-lg">Nothing here.</p>
          )}
          {query.hasNextPage ? (
            <button
              type="button"
              disabled={query.isFetchingNextPage}
              className={buttonClass("outline", "mt-6")}
              onClick={() => void query.fetchNextPage()}
            >
              {query.isFetchingNextPage ? "Loading…" : "Show older"}
            </button>
          ) : null}
        </>
      )}
    </section>
  );
}
