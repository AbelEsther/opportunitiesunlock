import { useQuery, useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { isMissing } from "@/lib/live/api";
import { call } from "@/lib/study/sync";

/** All of this is in docs/database/super-admin.sql, which decides what each person may do. */
export type AdminAccess = {
  super: boolean;
  owner_set: boolean;
  two_factor_ok: boolean;
  can_claim: boolean;
  /** This email already has a student, mentor or school account. */
  other_type: boolean;
  /** They have been asked to become the Super Admin. */
  offered: boolean;
  invited_by: string | null;
};
const KEY = ["account", "admin-access"];

/** Null data means the database part has not been added, and everything works as it did before. */
export const useAdminAccess = (enabled = true) =>
  useQuery({
    queryKey: KEY,
    enabled,
    retry: 1,
    staleTime: 60_000,
    queryFn: async (): Promise<AdminAccess | null> => {
      try {
        return await call<AdminAccess>("admin_access");
      } catch (error) {
        if (isMissing(error)) return null;
        throw error;
      }
    },
  });

/** After a change of role or a two-factor code, everything may be allowed or refused differently. */
export function useRefreshEverything() {
  const queries = useQueryClient();
  return () => queries.invalidateQueries();
}

export type AdminPerson = {
  id: string;
  email: string;
  suspended: boolean;
  since: string;
  me: boolean;
  super: boolean;
  offered: boolean;
};
export type AdminInvite = {
  id: string;
  email: string;
  reason: string;
  invited_by: string;
  approved_by: string | null;
  created_at: string;
  decided_at: string | null;
  expires_at: string | null;
  accepted_at: string | null;
  mine: boolean;
  status: "pending" | "approved" | "rejected" | "cancelled" | "accepted" | "expired";
};
export const useTeam = (enabled = true) =>
  useQuery({
    queryKey: ["admin", "team"],
    enabled,
    retry: false,
    refetchInterval: 60_000,
    queryFn: () => call<{ admins: AdminPerson[]; invites: AdminInvite[] }>("admin_team"),
  });

export type LogLine = {
  id: number;
  at: string;
  actor_email: string | null;
  /** A number, or a name for a school. Missing on lines from before docs/database/assign-and-logs.sql. */
  actor?: string | null;
  action: string;
  target: string | null;
  details: Record<string, unknown>;
};
export const readActivity = (before: number | null, by = "") =>
  call<LogLine[]>("admin_activity", { p_before: before, ...(by ? { p_by: by } : {}) });

/** Two-factor codes come from an app on a phone. The login service keeps and checks them, not our tables. */
const fail = (error: { message: string } | null) => {
  if (error) throw new Error(error.message);
};
export const twoFactor = {
  devices: async () => {
    const { data, error } = await supabase.auth.mfa.listFactors();
    fail(error);
    return data?.totp ?? [];
  },
  /** Starts setting up a phone. Any attempt that was never finished is cleared first. */
  start: async () => {
    const list = await supabase.auth.mfa.listFactors();
    fail(list.error);
    for (const factor of list.data?.all ?? [])
      if (factor.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: factor.id });
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      issuer: "UnlockJAMB",
      friendlyName: `Phone ${new Date().toISOString().slice(0, 19)}`,
    });
    fail(error);
    if (!data) throw new Error("failed");
    return { id: data.id, picture: data.totp.qr_code, secret: data.totp.secret };
  },
  check: async (factorId: string, code: string) => {
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    fail(error);
  },
  remove: async (factorId: string) => {
    const { error } = await supabase.auth.mfa.unenroll({ factorId });
    fail(error);
  },
};
