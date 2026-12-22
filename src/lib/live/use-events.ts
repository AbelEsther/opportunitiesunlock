import { useLiveLists } from "./api";
import { classPhase, watClock, watDate } from "./time";

export type LiveEvent = {
  id: string;
  kind: "class" | "quiz";
  /** The day in Nigeria, written like the days in the study plan. */
  date: string;
  time: string;
  title: string;
  detail: string;
};

/** The student's live classes and quizzes, for the study plan's calendar. */
export function useLiveEvents(): LiveEvent[] {
  const { role, classes, quizzes } = useLiveLists();
  if (role !== "student") return [];
  return [
    ...classes
      .filter((item) => !item.cancelled)
      .map((item) => ({
        id: item.id,
        kind: "class" as const,
        date: watDate(item.starts_at),
        time: watClock(item.starts_at),
        title: item.title,
        detail:
          classPhase(item, Date.now()) === "over"
            ? item.attended
              ? "Live class, attended"
              : "Live class, missed"
            : `Live class with ${item.teacher_name}`,
      })),
    ...quizzes
      .filter((item) => item.status === "published")
      .map((item) => ({
        id: item.id,
        kind: "quiz" as const,
        date: watDate(item.opens_at),
        time: watClock(item.opens_at),
        title: item.title,
        detail: "Live quiz opens",
      })),
  ].sort((a, b) => a.date.localeCompare(b.date));
}
