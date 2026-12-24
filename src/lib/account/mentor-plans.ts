import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { call } from "@/lib/study/sync";

import type { useMySchool } from "./school";

export type StudentPlan = {
  student_id: string;
  week: number;
  weeks: number;
  week_done: number;
  week_total: number;
  done: number;
  total: number;
  updated_at: string;
  /** Not sent until docs/database/week-reminders.sql is applied. */
  days_left?: number;
};

/** Missing until docs/database/study-progress.sql is applied, so no error is shown for it. */
export const usePlans = (id: string, enabled = true) =>
  useQuery({
    queryKey: ["account", "mentor-plans", id],
    enabled,
    retry: false,
    queryFn: () => call<StudentPlan[]>("mentor_plans"),
  });

/** The week is about to end and some of it is unfinished. */
export const isBehind = ({ days_left, week_done, week_total }: StudentPlan) =>
  days_left !== undefined && days_left >= 0 && days_left <= 2 && week_done < week_total;

type School = ReturnType<typeof useMySchool>["data"];
/** Approved, by us or by their school, so they can see students and teach. */
export const canTeach = (mentor: Tables<"mentors">, school: School) =>
  mentor.status === "approved" &&
  (!school?.teacher_status ||
    (school.teacher_status === "approved" && school.school_status === "active"));

export const useMyStudents = (id: string, enabled = true) =>
  useQuery({
    queryKey: ["account", "mentor-students", id],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        // Everything, because asking for a number by name fails until member-numbers.sql is applied.
        .select("*")
        .eq("mentor_id", id)
        .order("preferred_name");
      if (error) throw error;
      return data;
    },
  });
