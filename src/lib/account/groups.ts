import { useQuery } from "@tanstack/react-query";

import { isMissing } from "@/lib/live/api";
import { call } from "@/lib/study/sync";

import type { AdminData } from "./admin";
import type { Invite } from "./school";

/** All of this is in docs/database/assign-and-logs.sql, which decides what each person may do. */
export async function change(name: string, args: Record<string, unknown> = {}) {
  try {
    return { error: null, value: await call<unknown>(name, args) };
  } catch (error) {
    const message = isMissing(error) ? "GROUPS_OFF" : (error as Error).message;
    return { error: { message }, value: null };
  }
}

/** Opportunities Unlock is a group too. The database knows it as no school. */
export const OURS = "ours";
export const toSchool = (group: string) => (group === OURS ? null : group);

/** The school a mentor teaches at, or null for Opportunities Unlock. */
export const schoolOfMentor = (data: AdminData, mentorId: string) =>
  data.teachers.get(mentorId)?.school_id ?? null;
/** Approved, not paused, and approved by their school if they have one. */
export const canHaveStudents = (data: AdminData, mentor: AdminData["mentors"][number]) =>
  mentor.status === "approved" &&
  !mentor.suspended &&
  (data.teachers.get(mentor.user_id)?.status ?? "approved") === "approved";

export type SchoolStaff = {
  id: string;
  second: string | null;
  second_email: string | null;
  invited: string | null;
  teachers: Invite[];
};
export const useSchoolStaff = () =>
  useQuery({
    queryKey: ["admin", "school-staff"],
    retry: false,
    queryFn: () => call<SchoolStaff[]>("admin_school_staff"),
  });
