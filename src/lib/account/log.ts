import { useQuery } from "@tanstack/react-query";

import { wat } from "@/lib/live/time";
import { call } from "@/lib/study/sync";

import type { LogLine } from "./security";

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
  game_team: "Team Quest team of",
  mentor_ask: "Answered a mentor:",
  mentor_assignment: "Asked a mentor to take a student:",
  mentor_assignment_decision: "A mentor answered:",
  mentor_request: "Checked a mentor request:",
  message: "Changed a message",
  live_report: "Changed a report from a class or quiz",
  reply: "Answered a message",
  follow_up: "Follow-up with",
  outcome: "Admission of",
  report_downloaded: "Downloaded a report:",
  profile_edited: "Details of",
  picture: "Changed the picture or logo of",
  student: "Changed",
  mentor: "Changed",
  teacher: "Place in a group of",
  school: "Changed",
  class: "Class:",
  quiz: "Quiz:",
  competition: "Competition:",
  school_admin_invited: "Invited as an admin of the group:",
  school_admin_added: "Became an admin of the group:",
  school_admin_removed: "Removed as an admin of the group:",
  teachers_invited: "Added to the teacher list of",
  log_asked: "Asked for the activity log:",
  log_shared: "Shared the activity log with",
  log_refused: "Did not share the activity log with",
  question: "Game question",
};
const names: Record<string, string> = {
  changed: "changed",
  review_status: "review",
  consent_status: "parental consent",
  mentor_id: "mentor",
  school_id: "group",
  status: "status",
  due: "due",
  rows: "records",
  contact: "contact details",
  student_limit: "students allowed",
  teacher_limit: "teachers allowed",
  rejected_at: "rejected",
  student_code: "student code",
  teacher_code: "teacher code",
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
  teachers: "teachers",
};
const show = (key: string, value: unknown) =>
  value === null || value === undefined
    ? key === "school_id"
      ? "Opportunities Unlock"
      : "none"
    : value === true
      ? "yes"
      : value === false
        ? "no"
        : typeof value === "string" && /^\d{4}-\d\d-\d\dT/.test(value)
          ? wat(value)
          : String(value).replaceAll("_", " ");
const detail = ([key, value]: [string, unknown]) =>
  key === "added" || key === "deleted" || key === "edited"
    ? { added: "added", deleted: "removed", edited: "changed" }[key]
    : Array.isArray(value)
      ? `${names[key] ?? key} from ${show(key, value[0])} to ${show(key, value[1])}`
      : `${names[key] ?? key} ${show(key, value)}`;
export const lineText = ({ action, target, details }: LogLine) =>
  [
    [actions[action] ?? action, target].filter(Boolean).join(" "),
    // The target already names people, so an account's long id is left out.
    Object.entries(details)
      .filter(([, value]) => !/^[\da-f]{8}(-[\da-f]{4}){3}-/.test(String(value)))
      .map(detail)
      .join(", "),
  ]
    .filter(Boolean)
    .join(". ");
export const whoDid = ({ actor, actor_email }: LogLine) =>
  actor && actor_email && actor !== actor_email
    ? `${actor}, ${actor_email}`
    : (actor ?? actor_email ?? "outside the website");

/** Who did it, for the menu above the log. */
export const logPeople = {
  admin: "Opportunities Unlock administrators",
  school: "School and organisation admins",
  mentor: "Mentors",
  student: "Students",
} as const;

export type LogRequest = {
  id: string;
  school: string;
  asked_email: string;
  reason: string;
  from_day: string;
  to_day: string;
  created_at: string;
  approved: boolean | null;
  decided_at: string | null;
  /** Only our administrators see who decided. */
  decided_email?: string | null;
  note: string | null;
  expires_at: string | null;
  /** The school can read it now. */
  open: boolean;
};
export const LOG_REQUESTS = ["account", "log-requests"];
export const useLogRequests = (who: string, enabled = true) =>
  useQuery({
    queryKey: [...LOG_REQUESTS, who],
    enabled: enabled && who !== "",
    retry: false,
    refetchInterval: 60_000,
    queryFn: () => call<LogRequest[]>("log_requests_list"),
  });
export const readRequestLines = (p_id: string, p_before: number | null) =>
  call<LogLine[]>("log_request_lines", { p_id, p_before });
