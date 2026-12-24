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
  /** Missing until docs/database/mentor-requests.sql is applied. */
  stage?: "check" | "answer" | "refused";
  note?: string | null;
};
/** From docs/database/mentor-requests.sql. */
export type MentorRequest = {
  id: string;
  created_at: string;
  student: string;
  student_number: number | null;
  subjects: string[];
  exam_year: number;
  state: string;
  adult: boolean;
  consent: boolean;
  mentor: string;
  mentor_subjects: string[];
  mentor_students: number;
  /** How many they said they can support, if they told us. */
  mentor_limit: number | null;
  /** "check" waits for the group's administrator, and "mentor" for the mentor. */
  stage: "check" | "mentor" | "refused" | "accepted" | "declined" | "cancelled";
  passed_at: string | null;
  refused_at: string | null;
  decided_at: string | null;
  note: string | null;
  checked_by: string | null;
};
export type Incoming = {
  id: string;
  name: string;
  subjects: string[];
  exam_year: number;
  created_at: string;
  /** Asking for this person as their mentor, not to join a school. From docs/database/admin-mentors.sql. */
  for_mentor?: boolean;
};

export const links = {
  schools: (p_search: string) => read<FoundSchool[]>("find_schools", { p_search }),
  mentors: (search: { p_search: string } | { p_school: string }) =>
    read<FoundMentor[]>("find_mentors", search),
  askSchool: (p_school: string) => database.rpc("request_school", { p_school }),
  askMentor: (p_mentor: string) => database.rpc("request_mentor", { p_mentor }),
  cancel: (p_id: string) => database.rpc("cancel_link_request", { p_id }),
  check: (p_id: string, p_decision: "approve" | "refuse" | "pending", note = "") =>
    database.rpc("check_mentor_request", {
      p_id,
      p_decision,
      ...(note.trim() ? { p_note: note } : {}),
    }),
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

/** For our administrators, or for a school's: the requests in their own group. Null means it is not switched on yet. */
export const useMentorRequests = (who: string, enabled = true) =>
  useQuery({
    queryKey: ["account", "mentor-requests", who],
    enabled: enabled && who !== "",
    retry: false,
    refetchInterval: 60_000,
    queryFn: async () => {
      try {
        return await read<MentorRequest[]>("mentor_requests");
      } catch (error) {
        if (isMissing(error as Error)) return null;
        throw error;
      }
    },
  });
export const toCheck = (rows: MentorRequest[] | null | undefined) =>
  rows?.filter(({ stage }) => stage === "check").length ?? 0;

/** From docs/database/one-mentor.sql: each student a mentor has still to answer for, with that mentor's name. */
export const useWaitingFor = (side: "admin" | "account", enabled = true) =>
  useQuery({
    queryKey: [side, "waiting-for-mentor"],
    enabled,
    retry: false,
    refetchInterval: 60_000,
    queryFn: async () => {
      try {
        return await read<Record<string, string>>("waiting_for_mentor");
      } catch (error) {
        if (isMissing(error as Error)) return {};
        throw error;
      }
    },
  });
export const cancelAssignment = (p_student: string) =>
  database.rpc("cancel_assignment", { p_student });
