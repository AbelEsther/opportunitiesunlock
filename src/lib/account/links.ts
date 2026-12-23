import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

type Failure = { message: string; code?: string };
/** These functions are in docs/database/find-school-and-mentor.sql, not yet in the generated types. */
const database = supabase as unknown as {
  rpc: (
    name: string,
    args?: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: Failure | null }>;
};
async function read<T>(name: string, args?: Record<string, unknown>) {
  const { data, error } = await database.rpc(name, args);
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return data as T;
}

export type FoundSchool = { id: string; name: string; town: string; state: string };
export type FoundMentor = {
  id: string;
  name: string;
  subjects: string[];
  school_id: string | null;
  school: string | null;
};
export type MyRequest = {
  id: string;
  kind: "school" | "mentor";
  name: string;
  status: "pending" | "accepted" | "declined" | "cancelled";
  created_at: string;
};
export type Incoming = {
  id: string;
  name: string;
  subjects: string[];
  exam_year: number;
  created_at: string;
};

export const links = {
  schools: (p_search: string) => read<FoundSchool[]>("find_schools", { p_search }),
  mentors: (search: { p_search: string } | { p_school: string }) =>
    read<FoundMentor[]>("find_mentors", search),
  askSchool: (p_school: string) => database.rpc("request_school", { p_school }),
  askMentor: (p_mentor: string) => database.rpc("request_mentor", { p_mentor }),
  cancel: (p_id: string) => database.rpc("cancel_link_request", { p_id }),
  answer: (p_id: string, p_accept: boolean) =>
    database.rpc("answer_link_request", { p_id, p_accept }),
};

const isMissing = (error: Error | null) =>
  (error as (Error & { code?: string }) | null)?.code === "PGRST202";

/** The student's own requests. "off" means the database part has not been added yet. */
export function useMyRequests(id: string) {
  const query = useQuery({
    queryKey: ["account", "my-link-requests", id],
    retry: false,
    refetchInterval: 60_000,
    queryFn: () => read<MyRequest[]>("my_link_requests"),
  });
  return { requests: query.data ?? [], off: isMissing(query.error), refetch: query.refetch };
}

/** Who has asked this mentor or school. */
export const useIncoming = (id: string, enabled = true) =>
  useQuery({
    queryKey: ["account", "incoming-link-requests", id],
    enabled,
    retry: false,
    refetchInterval: 60_000,
    queryFn: () => read<Incoming[]>("incoming_link_requests"),
  });
