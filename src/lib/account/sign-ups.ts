import { supabase } from "@/integrations/supabase/client";

import type { AdminData } from "./admin";
import { reviewOf, studentReview } from "./review";

/**
 * Everyone who has signed up and needs an administrator's answer, and everyone who was rejected.
 * A school approves its own teachers, so they are not here.
 */
export function signUps({ students, mentors, schools, teachers }: AdminData) {
  const own = mentors.filter(({ user_id }) => !teachers.has(user_id));
  const waitingSchools = schools.filter(({ status }) => status === "pending");
  return {
    students: students.filter((row) => studentReview(row) === "pending"),
    mentors: own.filter(({ status }) => status === "pending"),
    schools: waitingSchools.filter((row) => !reviewOf(row).rejected_at),
    rejected: {
      students: students.filter((row) => studentReview(row) === "rejected"),
      mentors: own.filter(({ status }) => status === "declined"),
      schools: waitingSchools.filter((row) => reviewOf(row).rejected_at),
    },
  };
}
export type SignUps = ReturnType<typeof signUps>;

type Answer = PromiseLike<{ error: { message: string; code?: string } | null }>;
const database = supabase as unknown as {
  rpc: (name: string, args: Record<string, unknown>) => Answer;
};
/** Says so plainly if the database part has not been added. */
async function send(name: string, args: Record<string, unknown>) {
  const { error } = await database.rpc(name, args);
  return { error: error?.code === "PGRST202" ? { message: "REVIEWS_OFF" } : error };
}
export const reviewStudent = (p_student_id: string, p_approve: boolean, note = "") =>
  send("admin_review_student", {
    p_student_id,
    p_approve,
    ...(note.trim() ? { p_note: note } : {}),
  });
/** From docs/database/change-decisions.sql. */
export const setPending = (p_kind: "student" | "mentor" | "school", p_id: string) =>
  send("admin_set_pending", { p_kind, p_id });
export const rejectSchool = (p_school_id: string, note = "") =>
  send("admin_reject_school", { p_school_id, ...(note.trim() ? { p_note: note } : {}) });
