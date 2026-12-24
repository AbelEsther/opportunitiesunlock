import { useQuery } from "@tanstack/react-query";

import { isMissing } from "@/lib/live/api";
import { endOf } from "@/lib/live/time";
import { call } from "@/lib/study/sync";

/** Someone who asked for a class. `at` is null for requests made before the date was kept. */
export type Asker = {
  kind: "student" | "mentor" | "school";
  name: string;
  /** Only our own administrators get emails. */
  email: string | null;
  school: string | null;
  at: string | null;
};
export type BoardRequest = {
  id: string;
  subject: string;
  topic: string;
  created_at: string;
  closed: boolean;
  class_id: string | null;
  askers: Asker[];
};
type Host = {
  host: string;
  host_kind: "admin" | "mentor" | "school";
  host_email: string | null;
  school: string | null;
  /** False for a teacher’s own class or quiz, which their school can see but not open. */
  open?: boolean;
};
export type BoardClass = Host & {
  id: string;
  title: string;
  subject: string;
  topic: string;
  starts_at: string;
  minutes: number;
  cancelled: boolean;
  teacher: string;
  invited: number;
  attended: number;
  askers: Asker[];
  events: {
    id: number;
    kind: "scheduled" | "moved" | "cancelled";
    from: string | null;
    to: string | null;
    at: string;
    by: string | null;
  }[];
};
export type BoardQuiz = Host & {
  id: string;
  title: string;
  subject: string;
  opens_at: string;
  closes_at: string;
  minutes: number;
  questions: number;
  invited: number;
  took_part: number;
  submitted: number;
  average: number | null;
};

export const askerKind = { student: "Student", mentor: "Mentor", school: "School" } as const;

export type ClassState = "upcoming" | "ongoing" | "completed" | "cancelled";
export function classState(
  item: Pick<BoardClass, "starts_at" | "minutes" | "cancelled">,
  now: number,
): ClassState {
  if (item.cancelled) return "cancelled";
  if (now >= endOf(item)) return "completed";
  return now >= new Date(item.starts_at).getTime() ? "ongoing" : "upcoming";
}
/** Moved is part of a class's history, so a moved class can also be upcoming or completed. */
export const wasMoved = (item: Pick<BoardClass, "events">) =>
  item.events.some(({ kind }) => kind === "moved");

/** Under "live", so scheduling a class or removing a request brings it up to date. */
const useBoard = <T>(name: string) =>
  useQuery({
    queryKey: ["live", "admin", name],
    refetchInterval: 60_000,
    retry: (count, error) => count < 1 && !isMissing(error),
    queryFn: () => call<T>(name),
  });
/** `group` is for the admins of a school or organisation: only their own. */
export const useClassBoard = (group = false) =>
  useBoard<{ requests: BoardRequest[]; classes: BoardClass[] }>(
    group ? "group_class_board" : "admin_class_board",
  );
export const useQuizBoard = (group = false) =>
  useBoard<BoardQuiz[]>(group ? "group_quiz_board" : "admin_quiz_board");
