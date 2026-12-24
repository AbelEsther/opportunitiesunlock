import { useQuery } from "@tanstack/react-query";

import { isMissing } from "@/lib/live/api";
import { call } from "@/lib/study/sync";

/** docs/database/mentoring-time.sql has the same list. */
export const mentorTimes = ["3m", "6m", "12m", "more", "unsure"] as const;
export type MentorTime = (typeof mentorTimes)[number];
export const timeNames: Record<MentorTime, string> = {
  "3m": "Up to 3 months",
  "6m": "3 to 6 months",
  "12m": "6 to 12 months",
  more: "More than a year",
  unsure: "I am not sure yet",
};
export const readTime = (value: string) => mentorTimes.find((time) => time === value);

/** Goes before the application itself. Does nothing until the database part is there, so people can still join. */
export async function saveMentorTime(p_time: MentorTime | undefined) {
  if (!p_time) return;
  try {
    await call<null>("save_mentoring_time", { p_time });
  } catch (error) {
    if (!isMissing(error)) throw error;
  }
}

/** For administrators, every mentor. For a school’s admins, their own mentors. */
export const useMentorTimes = () =>
  useQuery({
    queryKey: ["account", "mentor-times"],
    retry: false,
    staleTime: 60_000,
    queryFn: () => call<Record<string, MentorTime>>("mentor_times"),
  });
export const timeName = (time: MentorTime) =>
  time === "unsure" ? "Not sure yet" : timeNames[time];
