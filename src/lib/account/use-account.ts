import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Account =
  | { status: "loading" }
  | { status: "signed-out" }
  /** Logged in, but we could not load their details, usually because there is no connection. */
  | { status: "unreachable"; retry: () => void }
  | { status: "new"; email: string }
  | { status: "student"; email: string; student: Tables<"students">; suspended: boolean }
  | { status: "other"; email: string };

const KEY = "account";

export function useAccount(): Account {
  const queries = useQueryClient();
  /** Undefined until the browser has checked for a saved login. */
  const [user, setUser] = useState<{ id: string; email: string } | null>();

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, session) => {
      const next = session ? { id: session.user.id, email: session.user.email ?? "" } : null;
      setUser((old) => (old !== undefined && old?.id === next?.id ? old : next));
      if (!next) queries.removeQueries({ queryKey: [KEY] });
    });
    return () => data.subscription.unsubscribe();
  }, [queries]);

  const id = user?.id;
  const query = useQuery({
    queryKey: [KEY, id],
    enabled: id !== undefined,
    networkMode: "always",
    retry: 1,
    queryFn: async () => {
      const [profile, student] = await Promise.all([
        supabase.from("profiles").select("suspended").eq("user_id", id!).maybeSingle(),
        supabase.from("students").select("*").eq("user_id", id!).maybeSingle(),
      ]);
      if (profile.error ?? student.error) throw profile.error ?? student.error;
      return { profile: profile.data, student: student.data };
    },
  });

  if (user === undefined) return { status: "loading" };
  if (user === null) return { status: "signed-out" };
  if (query.isError) return { status: "unreachable", retry: () => void query.refetch() };
  if (!query.data) return { status: "loading" };
  const { profile, student } = query.data;
  if (!profile) return { status: "new", email: user.email };
  if (!student) return { status: "other", email: user.email };
  return { status: "student", email: user.email, student, suspended: profile.suspended };
}

export function useRefreshAccount() {
  const queries = useQueryClient();
  return () => queries.invalidateQueries({ queryKey: [KEY] });
}
