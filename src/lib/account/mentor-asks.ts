import { useQuery } from "@tanstack/react-query";

import { call } from "@/lib/study/sync";

/** From docs/database/mentor-asks.sql. A mentor asks for one student, or offers a number of places. */
export type MentorAsk = {
  id: string;
  kind: "student" | "places";
  status: "pending" | "approved" | "declined" | "cancelled" | "done" | "over";
  created_at: string;
  decided_at: string | null;
  reason: string | null;
  note: string | null;
  places: number | null;
  from_day: string | null;
  until_day: string | null;
  days: string[];
  times: string[];
  hours: number | null;
  /** The students given so far, by name. */
  given: string[];
  student: {
    name: string;
    /** The rest is for administrators. */
    subjects?: string[];
    exam_year?: number;
    consent?: boolean;
    mentor?: string | null;
  } | null;
};
export type GroupAsk = MentorAsk & {
  mentor: string;
  mentor_subjects: string[];
  mentor_students: number;
  mentor_limit: number | null;
};
export type FreeStudent = { id: string; name: string; subjects: string[]; exam_year: number };

export const ASKS = ["account", "mentor-asks"];
export const useMyAsks = (id: string) =>
  useQuery({
    queryKey: [...ASKS, "mine", id],
    retry: false,
    refetchInterval: 60_000,
    queryFn: () => call<MentorAsk[]>("my_mentor_asks"),
  });
export const useGroupAsks = (who: string, enabled = true) =>
  useQuery({
    queryKey: [...ASKS, "group", who],
    enabled: enabled && who !== "",
    retry: false,
    refetchInterval: 60_000,
    queryFn: () => call<GroupAsk[]>("group_mentor_asks"),
  });
export const useFreeStudents = (who: string) =>
  useQuery({
    queryKey: [...ASKS, "free", who],
    retry: false,
    queryFn: () => call<FreeStudent[]>("group_free_students"),
  });

const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
export const dayText = (day: string) => date.format(new Date(`${day}T00:00:00Z`));
export const period = ({ from_day, until_day }: MentorAsk) =>
  from_day && until_day ? `${dayText(from_day)} to ${dayText(until_day)}` : "";
export const when = ({ days, times, hours }: MentorAsk) =>
  `${days.join(", ")}. ${times.join(", ")}. ${hours} ${hours === 1 ? "hour" : "hours"} a week`;
