import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { useLive } from "@/lib/live/api";
import type { Report } from "@/lib/live/types";

import { useAdminData } from "./admin";
import { unreadChats, useChats } from "./chats";
import { useLogRequests } from "./log";
import { useGroupAsks } from "./mentor-asks";
import { useItems } from "./items";
import { toCheck, useMentorRequests } from "./links";
import { useAdminAccess, useTeam } from "./security";
import { studentReview } from "./review";
import { signUps } from "./sign-ups";
import { isDue, useFollowUps } from "./support";
import type { AdminSection } from "./admin-sections";

/** How many people or messages are waiting in each section, where we know it. */
export type Waiting = Partial<Record<AdminSection, number>>;

export function useWaiting(admin: boolean, who: string): Waiting {
  const access = useAdminAccess(admin).data;
  // Before two-factor, the database would refuse every one of these.
  const enabled = admin && access !== undefined && (!access?.owner_set || access.two_factor_ok);
  const { data } = useAdminData(enabled);
  const messages = useQuery({
    queryKey: ["admin", "cases", "count"],
    enabled,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("reports")
        .select("id", { count: "exact", head: true })
        .neq("status", "resolved");
      if (error) throw error;
      return count ?? 0;
    },
  });
  const reports = useLive<Report[]>("list_reports", {}, { who, enabled, often: true });
  const team = useTeam(enabled && access?.super === true).data;
  const items = useItems(enabled && access?.super === true).data;
  const inbox = useChats(enabled ? who : "").data;
  const requests = useMentorRequests(who, enabled).data;
  const asks = useGroupAsks(who, enabled).data;
  const logs = useLogRequests(who, enabled).data;
  const follow = useFollowUps(enabled).data;
  if (!data) return {};
  const waiting = signUps(data);
  return {
    inbox: unreadChats(inbox),
    followups: follow?.items.filter(isDue).length ?? 0,
    requests: toCheck(requests) + (asks?.filter(({ status }) => status === "pending").length ?? 0),
    questions: items?.filter(({ status }) => status === "pending").length ?? 0,
    activity: logs?.filter(({ decided_at }) => !decided_at).length ?? 0,
    team: team?.invites.filter(({ status }) => status === "pending").length ?? 0,
    applications: waiting.students.length + waiting.mentors.length + waiting.schools.length,
    consent: data.students.filter(
      (row) => row.consent_status === "pending" && studentReview(row) !== "rejected",
    ).length,
    // Concerns from live classes and quizzes are in the same list as the contact form.
    messages: (messages.data ?? 0) + (reports.data?.length ?? 0),
  };
}
