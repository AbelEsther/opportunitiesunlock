import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSessionUser } from "./session";
import { useViewing, viewedAccount } from "./view-as";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Account =
  | { status: "loading" }
  | { status: "signed-out" }
  /** Logged in, but we could not load their details, usually because there is no connection. */
  | { status: "unreachable"; retry: () => void }
  | {
      status: "new";
      email: string;
      admin: boolean;
      suspended: boolean;
      /** An administrator who is a mentor too. */
      mentor: Tables<"mentors"> | null;
    }
  | {
      status: "student";
      email: string;
      student: Tables<"students">;
      /** Their application, if they have asked to become a mentor with this account. */
      applied: Tables<"mentors"> | null;
      suspended: boolean;
      admin: boolean;
    }
  | {
      status: "mentor";
      email: string;
      mentor: Tables<"mentors">;
      suspended: boolean;
      admin: boolean;
    }
  | {
      status: "school";
      email: string;
      school: Tables<"schools">;
      /** An admin of a school who is a mentor there too. */
      mentor: Tables<"mentors"> | null;
      suspended: boolean;
      admin: boolean;
    };

const KEY = "account";

export function useAccount(): Account {
  const user = useSessionUser();

  const view = useViewing();
  const id = user?.id;
  const query = useQuery({
    queryKey: [KEY, id],
    enabled: id !== undefined && !view,
    networkMode: "always",
    retry: 1,
    // The menu on every page needs this, so it is not asked for again each time.
    staleTime: 60_000,
    queryFn: async () => {
      const [profile, student, mentor, school, roles] = await Promise.all([
        supabase.from("profiles").select("suspended").eq("user_id", id!).maybeSingle(),
        supabase.from("students").select("*").eq("user_id", id!).maybeSingle(),
        supabase.from("mentors").select("*").eq("user_id", id!).maybeSingle(),
        supabase.from("schools").select("*").eq("owner_id", id!).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", id!),
      ]);
      const error = profile.error ?? student.error ?? mentor.error ?? school.error ?? roles.error;
      if (error) throw error;
      let run = school.data;
      if (!run && roles.data?.some(({ role }) => role === "school")) {
        // The second admin of a school. The database shows them only the one they help to run.
        const second = await supabase.from("schools").select("*").limit(1).maybeSingle();
        if (second.error) throw second.error;
        run = second.data;
      }
      return {
        suspended: profile.data?.suspended ?? false,
        student: student.data,
        mentor: mentor.data,
        school: run,
        admin: roles.data?.some(({ role }) => role === "admin") ?? false,
      };
    },
  });

  if (user === undefined) return { status: "loading" };
  if (user === null) return { status: "signed-out" };
  const viewed = view ? viewedAccount() : null;
  if (viewed) return viewed;
  if (query.isError) return { status: "unreachable", retry: () => void query.refetch() };
  if (!query.data) return { status: "loading" };
  const { student, mentor, school, suspended, admin } = query.data;
  const { email } = user;
  // Administrators, here or of a school, keep that type of account. They can be a mentor beside it.
  const also = mentor?.status === "approved" ? mentor : null;
  if (admin) return { status: "new", email, admin, suspended, mentor: also };
  if (school) return { status: "school", email, school, suspended, admin, mentor: also };
  if (student) return { status: "student", email, student, applied: mentor, suspended, admin };
  if (mentor) return { status: "mentor", email, mentor, suspended, admin };
  return { status: "new", email, admin, suspended, mentor: null };
}

export function useRefreshAccount() {
  const queries = useQueryClient();
  return () => queries.invalidateQueries({ queryKey: [KEY] });
}
