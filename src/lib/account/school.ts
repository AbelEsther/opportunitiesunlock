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
export function useSchoolPeople(id: string, enabled = true) {
  return useQuery({
    enabled,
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

/** Who is paused, and whether the group did it. Null until docs/database/group-pauses.sql is applied. */
export const usePausedPeople = (id: string) =>
  useQuery({
    queryKey: ["account", "school", id, "paused"],
    retry: false,
    queryFn: async () => {
      const { data, error } = await database.rpc("group_paused");
      if (error) {
        if ((error as { code?: string }).code === "PGRST202") return null;
        throw error;
      }
      return data as Record<string, boolean>;
    },
  });
export const groupPeople = {
  pause: (p_user: string, p_paused: boolean) =>
    database.rpc("group_set_paused", { p_user, p_paused }),
  removeStudent: (p_student: string) => database.rpc("group_remove_student", { p_student }),
};

/** Each person's number, for a school's own people. Fails quietly until docs/database/member-numbers.sql is applied. */
export const useSchoolNumbers = (id: string) =>
  useQuery({
    queryKey: ["account", "school", id, "numbers"],
    retry: false,
    queryFn: () => read<Record<string, number>>("school_numbers"),
  });

/** What docs/database/school-checks.sql adds to a school. Not yet in the generated types. */
export type SchoolExtra = {
  address?: string | null;
  school_phone?: string | null;
  website?: string | null;
  approval_number?: string | null;
  declared_at?: string | null;
  check_needed?: boolean;
  kind?: GroupKind;
};
export const schoolExtra = (school: object) => school as SchoolExtra;

/** From docs/database/groups-and-chats.sql. Everything before it is a school. */
export type GroupKind = "school" | "organisation";
export const groupWord = (school: object): GroupKind => schoolExtra(school).kind ?? "school";

/** Who may set up an organisation, and below, a school. The database has the same lists. */
export const organisationRoles = [
  "Founder or director",
  "Programme manager or coordinator",
  "Administrator",
] as const;
export const schoolRoles = [
  "Owner or proprietor",
  "Principal or head teacher",
  "Vice principal",
  "School administrator",
] as const;

export type SchoolForm = Record<
  "name" | "town" | "state" | "contact_name" | "contact_role" | "phone",
  string
> & {
  address: string;
  school_phone: string;
  website: string;
  approval_number: string;
  declared: boolean;
  kind: GroupKind;
};
export async function registerSchool(p: SchoolForm) {
  const result = await database.rpc("register_checked_school", { p });
  if (result.error?.code !== "PGRST202") return result;
  // Until the new function is applied, the details it needs cannot be saved.
  return supabase.rpc("register_school", {
    p_name: p.name,
    p_town: p.town,
    p_state: p.state,
    p_contact_name: p.contact_name,
    p_contact_role: p.contact_role,
    p_phone: p.phone,
  });
}

export type SchoolCheck = { id: string; by: string | null; at: string };
export const schoolChecks = {
  list: () => read<SchoolCheck[]>("admin_school_checks"),
  /** Records that this administrator checked the school. */
  save: async (p_school_id: string) => {
    const { error } = await database.rpc("admin_check_school", { p_school_id });
    return { error: error?.code === "PGRST202" ? null : error };
  },
};

/** Runs one change to an account, then loads the account again. */
export function useAccountAction() {
  const queries = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (action: () => PromiseLike<{ error: { message: string } | null }>) => {
    setBusy(true);
    setError("");
    // Something saved on the way, such as their age, can fail too, and then it throws.
    const result = await Promise.resolve()
      .then(action)
      .catch((problem: unknown) => ({
        error: { message: problem instanceof Error ? problem.message : "" },
      }));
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
  /** The same two for our administrators, from docs/database/assign-and-logs.sql. */
  addTo: (p_school: string, rows: readonly { name: string; email: string; subjects: string[] }[]) =>
    database.rpc("admin_add_teachers", {
      p_school,
      p_teachers: rows.map(({ name, email, subjects }) => ({ name, email, subjects })),
    }),
  removeFrom: (p_school: string, p_email: string) =>
    database.rpc("admin_remove_teacher_invite", { p_school, p_email }),
  accept: (args: {
    p_school_id: string;
    p_full_name: string;
    p_subjects: string[];
    p_is_adult: boolean;
  }) => database.rpc("accept_school_invite", args),
};
