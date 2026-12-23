import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { supabase } from "@/integrations/supabase/client";

import { friendly } from "./details";

/** For a student or teacher: their school, or null. */
export function useMySchool(id: string) {
  return useQuery({
    queryKey: ["account", "my-school", id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_my_school");
      if (error) throw error;
      return data[0] ?? null;
    },
  });
}

/** For a school: its own students and teachers. The database sends nothing while it is not active. */
export function useSchoolPeople(id: string) {
  return useQuery({
    queryKey: ["account", "school", id],
    queryFn: async () => {
      const [students, teachers] = await Promise.all([
        supabase.rpc("school_list_students"),
        supabase.rpc("school_list_teachers"),
      ]);
      const error = students.error ?? teachers.error;
      if (error) throw error;
      return { students: students.data ?? [], teachers: teachers.data ?? [] };
    },
  });
}

/** Runs one change to an account, then loads the account again. */
export function useAccountAction() {
  const queries = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (action: () => PromiseLike<{ error: { message: string } | null }>) => {
    setBusy(true);
    setError("");
    const result = await action();
    if (result.error) setError(friendly(result.error));
    else await queries.invalidateQueries({ queryKey: ["account"] });
    setBusy(false);
    return !result.error;
  };
  return { busy, error, run };
}
