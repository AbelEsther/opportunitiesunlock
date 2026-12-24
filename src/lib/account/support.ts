import { useQuery } from "@tanstack/react-query";

import { isMissing } from "@/lib/live/api";
import { call } from "@/lib/study/sync";

/** All of this is in docs/database/support-and-reports.sql, and only for our administrators. */
export type SupportRow = {
  id: string;
  name: string;
  group: string;
  mentor: string | null;
  last_active: string | null;
  joined: string;
  inactive: boolean;
  missed: number;
  quizzes: number;
  absent: number;
  drop_from: number | null;
  drop_to: number | null;
  drop_kind: string | null;
};
export type FollowUp = {
  id: string;
  person_id: string;
  person: string;
  kind: "student" | "mentor";
  reason: string;
  assigned_to: string | null;
  assignee: string | null;
  mine: boolean;
  due: string;
  created_at: string;
  created_by: string | null;
  resolved_at: string | null;
  resolved_by: string | null;
  notes: { at: string; by: string | null; body: string }[];
};
export type FollowUps = { admins: { id: string; name: string; me: boolean }[]; items: FollowUp[] };
export type Outcome = {
  institution: string;
  course: string;
  year: number;
  proof: keyof typeof proofs | null;
  verified_at: string | null;
  verified_by: string | null;
};
export const proofs = {
  admission_letter: "The admission letter",
  jamb_caps: "Their JAMB CAPS page",
  school_portal: "The university’s portal",
} as const;
export type Download = {
  at: string;
  by_email: string;
  kind: string;
  columns: string[];
  filters: Record<string, string>;
  rows: number | null;
  format: string;
  contact: boolean;
};
type Count = number | string | null;
export type Results = {
  numbers: Record<string, Count>;
  by: {
    gender: Record<string, Count>;
    state: Record<string, Count>;
    subject: Record<string, Count>;
  };
};

const use = <T>(name: string, args: Record<string, unknown> = {}, enabled = true) =>
  useQuery({
    queryKey: ["admin", name, args],
    enabled,
    retry: false,
    queryFn: () => call<T>(name, args),
  });
export const useSupport = () => use<SupportRow[]>("admin_support");
export const useMentorLimits = () => use<Record<string, number>>("admin_mentor_limits");
export const useFollowUps = (enabled = true) => use<FollowUps>("admin_follow_ups", {}, enabled);
export const useOutcome = (p_student: string) =>
  use<Outcome | null>("admin_outcome", { p_student });
export const useDownloads = () => use<Download[]>("admin_downloads");
export const useResults = (p_filters: Record<string, string>, p_public: boolean) =>
  use<Results>("programme_results", { p_filters, p_public });
export const useReport = (p_kind: string, p_columns: string[], p_filters: Record<string, string>) =>
  use<{ total: number; rows: Record<string, Count>[] }>(
    "admin_report",
    { p_kind, p_columns, p_filters },
    p_columns.length > 0,
  );

export const notReady = (error: Error | null) =>
  isMissing(error) ? "This will open soon." : "We could not load this. Check your connection.";
/** Today in Nigeria, as the database counts it. */
export const nigerianToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
export const isLate = ({ due, resolved_at }: FollowUp) => !resolved_at && due < nigerianToday();
export const isDue = ({ due, resolved_at }: FollowUp) => !resolved_at && due <= nigerianToday();

/** The choices on the Downloads page. `extra` ones start unticked, and `contact` ones are for the Super Admin only. */
type Column = { key: string; name: string; extra?: true; contact?: true };
const extra = true as const;
const contact = true as const;
export const reports: Record<string, { name: string; about: string; columns: Column[] }> = {
  students: {
    name: "Students",
    about: "One line for each student, with their classes, quizzes and scores.",
    columns: [
      { key: "number", name: "Number" },
      { key: "name", name: "Full name" },
      { key: "group", name: "Group" },
      { key: "mentor", name: "Mentor" },
      { key: "subjects", name: "Subjects" },
      { key: "exam_year", name: "Exam year" },
      { key: "state", name: "State", extra },
      { key: "status", name: "Account" },
      { key: "consent", name: "Consent", extra },
      { key: "joined", name: "Joined" },
      { key: "last_active", name: "Last active" },
      { key: "first_score", name: "First full test (%)" },
      { key: "latest_score", name: "Latest full test (%)" },
      { key: "sessions", name: "Study sessions done", extra },
      { key: "classes_invited", name: "Classes invited to" },
      { key: "present", name: "Present" },
      { key: "absent", name: "Absent" },
      { key: "excused", name: "Excused" },
      { key: "unmarked", name: "Attendance not marked" },
      { key: "quizzes", name: "Live quizzes invited to" },
      { key: "quizzes_taken", name: "Live quizzes taken" },
      { key: "quizzes_missed", name: "Live quizzes missed" },
      { key: "quiz_average", name: "Live quiz average (%)" },
      { key: "outcome", name: "Verified admission", extra },
      { key: "age", name: "Age", extra },
      { key: "gender", name: "Gender", extra },
      { key: "email", name: "Email", contact },
      { key: "whatsapp", name: "WhatsApp", contact },
      { key: "guardian_name", name: "Parent or guardian", contact },
      { key: "guardian_email", name: "Parent or guardian’s email", contact },
    ],
  },
  mentors: {
    name: "Mentors and teachers",
    about: "One line for each mentor, with their students, classes and quizzes.",
    columns: [
      { key: "number", name: "Number" },
      { key: "name", name: "Full name" },
      { key: "group", name: "Group" },
      { key: "subjects", name: "Subjects" },
      { key: "status", name: "Account" },
      { key: "joined", name: "Joined" },
      { key: "students", name: "Students now" },
      { key: "can_support", name: "Said they can support" },
      { key: "classes_scheduled", name: "Past classes scheduled" },
      { key: "classes_marked", name: "Past classes with attendance" },
      { key: "quizzes_closed", name: "Live quizzes closed" },
      { key: "follow_ups", name: "Open follow-ups", extra },
      { key: "age", name: "Age", extra },
      { key: "gender", name: "Gender", extra },
      { key: "email", name: "Email", contact },
      { key: "whatsapp", name: "WhatsApp", contact },
    ],
  },
  attendance: {
    name: "Class attendance",
    about: "One line for each student invited to each class that is over.",
    columns: [
      { key: "date", name: "Class date" },
      { key: "class", name: "Class" },
      { key: "subject", name: "Subject" },
      { key: "teacher", name: "Teacher" },
      { key: "number", name: "Student number" },
      { key: "name", name: "Student" },
      { key: "group", name: "Group" },
      { key: "attendance", name: "Attendance" },
      { key: "joined_at", name: "Joined at" },
    ],
  },
  quizzes: {
    name: "Live quiz results",
    about: "One line for each student invited to each live quiz that has closed.",
    columns: [
      { key: "date", name: "Closed" },
      { key: "quiz", name: "Quiz" },
      { key: "subject", name: "Subject" },
      { key: "host", name: "Host" },
      { key: "number", name: "Student number" },
      { key: "name", name: "Student" },
      { key: "group", name: "Group" },
      { key: "taken", name: "Taken" },
      { key: "score", name: "Score (%)" },
    ],
  },
};
