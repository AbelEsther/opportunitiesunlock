import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { supabase } from "@/integrations/supabase/client";

import { friendly } from "./details";

/** For a student or teacher: their school, or null. */
export function useMySchool(id: string, enabled = true) {
  return useQuery({
    queryKey: ["account", "my-school", id],
    enabled,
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

type Failure = { message: string; code?: string };
/** These functions are in docs/database/school-teacher-list.sql, not yet in the generated types. */
const database = supabase as unknown as {
  rpc: (
    name: string,
    args?: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: Failure | null }>;
};
async function read<T>(name: string) {
  const { data, error } = await database.rpc(name);
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return data as T;
}

export type Invite = { email: string; full_name: string; subjects: string[] };
export type MyInvite = {
  school_id: string;
  school_name: string;
  full_name: string;
  subjects: string[];
};

/** The list of teachers a school uploads, and the teacher's side of it. */
export const teacherList = {
  invites: () => read<Invite[]>("school_list_invites"),
  mine: () => read<MyInvite[]>("my_school_invites"),
  add: (rows: readonly { name: string; email: string; subjects: string[] }[]) =>
    database.rpc("school_add_teachers", {
      p_teachers: rows.map(({ name, email, subjects }) => ({ name, email, subjects })),
    }),
  remove: (p_email: string) => database.rpc("school_remove_invite", { p_email }),
  accept: (args: {
    p_school_id: string;
    p_full_name: string;
    p_subjects: string[];
    p_is_adult: boolean;
  }) => database.rpc("accept_school_invite", args),
};
