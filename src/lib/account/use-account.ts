import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSessionUser } from "./session";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Account =
  | { status: "loading" }
  | { status: "signed-out" }
  /** Logged in, but we could not load their details, usually because there is no connection. */
  | { status: "unreachable"; retry: () => void }
  | { status: "new"; email: string; admin: boolean; suspended: boolean }
  | {
      status: "student";
      email: string;
      student: Tables<"students">;
      suspended: boolean;
      admin: boolean;
    }
  | {
      status: "mentor";
      email: string;
      mentor: Tables<"mentors">;
      suspended: boolean;
      admin: boolean;
    };

const KEY = "account";

export function useAccount(): Account {
  const user = useSessionUser();

  const id = user?.id;
  const query = useQuery({
    queryKey: [KEY, id],
    enabled: id !== undefined,
    networkMode: "always",
    retry: 1,
    queryFn: async () => {
      const [profile, student, mentor, roles] = await Promise.all([
        supabase.from("profiles").select("suspended").eq("user_id", id!).maybeSingle(),
        supabase.from("students").select("*").eq("user_id", id!).maybeSingle(),
        supabase.from("mentors").select("*").eq("user_id", id!).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", id!),
      ]);
      const error = profile.error ?? student.error ?? mentor.error ?? roles.error;
      if (error) throw error;
      return {
        suspended: profile.data?.suspended ?? false,
        student: student.data,
        mentor: mentor.data,
        admin: roles.data?.some(({ role }) => role === "admin") ?? false,
      };
    },
  });

  if (user === undefined) return { status: "loading" };
  if (user === null) return { status: "signed-out" };
  if (query.isError) return { status: "unreachable", retry: () => void query.refetch() };
  if (!query.data) return { status: "loading" };
  const { student, mentor, suspended, admin } = query.data;
  const { email } = user;
  if (student) return { status: "student", email, student, suspended, admin };
  if (mentor) return { status: "mentor", email, mentor, suspended, admin };
  return { status: "new", email, admin, suspended };
}

export function useRefreshAccount() {
  const queries = useQueryClient();
  return () => queries.invalidateQueries({ queryKey: [KEY] });
}
