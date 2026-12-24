import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { friendly } from "@/lib/account/details";
import { isApproved } from "@/lib/account/review";
import { useAccount, type Account } from "@/lib/account/use-account";

import type { LiveClass, LiveQuiz } from "./types";

type Failure = { message: string; code?: string };
/** These functions are in docs/database/live-quizzes-and-classes.sql, not yet in the generated types. */
const database = supabase as unknown as {
  rpc: (
    name: string,
    args?: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: Failure | null }>;
};

export async function call<T = void>(name: string, args: Record<string, unknown> = {}) {
  const { data, error } = await database.rpc(`live_${name}`, args);
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return data as T;
}

const codeOf = (error: unknown) => (error as Failure | null)?.code;
/** The database has no such function, so this part of the site has not been switched on. */
export const isMissing = (error: unknown) => codeOf(error) === "PGRST202";
/** Visitors who are not logged in may not call anything. */
const isRefused = (error: unknown) => codeOf(error) === "42501" || codeOf(error) === "PGRST301";

export type Role =
  "visitor" | "student" | "waiting" | "review" | "mentor" | "school" | "admin" | "none";

/** What this person may do here. The database checks it again on every call. */
export function roleOf(account: Account): Role | "loading" | "unreachable" {
  if (account.status === "loading" || account.status === "unreachable") return account.status;
  if (account.status === "signed-out") return "visitor";
  if (account.status !== "new" && account.suspended) return "none";
  if (account.admin) return "admin";
  if (account.status === "student") {
    if (!isApproved(account.student)) return "review";
    return account.student.consent_status === "pending" ? "waiting" : "student";
  }
  // The admins of a school or organisation run things for the whole group, even if they mentor in it too.
  if (account.status === "school") return account.school.status === "active" ? "school" : "none";
  return account.status === "mentor" && account.mentor.status === "approved" ? "mentor" : "none";
}

export const isHost = (role: string) => role === "mentor" || role === "school" || role === "admin";
/** They can invite anyone in the list they get, and choose a teacher. */
export const isWide = (role: string) => role === "school" || role === "admin";

export function useLive<T>(
  name: string,
  args: Record<string, unknown> = {},
  { who, enabled = true, often = false }: { who: string; enabled?: boolean; often?: boolean },
) {
  return useQuery({
    queryKey: ["live", who, name, args],
    enabled,
    networkMode: "always",
    refetchInterval: often ? 60_000 : false,
    retry: (count, error) => count < 1 && !isMissing(error) && !isRefused(error),
    queryFn: () => call<T>(name, args),
  });
}

/** Who is asking, and their classes and quizzes. Used by every page that shows either. */
export function useLiveLists() {
  const account = useAccount();
  const role = roleOf(account);
  const who = "email" in account ? account.email : "visitor";
  const enabled = role !== "loading" && role !== "unreachable";
  const classes = useLive<LiveClass[]>("list_classes", {}, { who, enabled, often: true });
  const quizzes = useLive<LiveQuiz[]>("list_quizzes", {}, { who, enabled, often: true });
  return {
    account,
    role,
    who,
    classes: classes.data ?? [],
    quizzes: quizzes.data ?? [],
    /** "off" means the database part has not been added yet. */
    status: isMissing(classes.error)
      ? ("off" as const)
      : role === "unreachable" || (role !== "visitor" && (classes.isError || quizzes.isError))
        ? ("failed" as const)
        : role === "loading" || classes.isPending || quizzes.isPending
          ? ("loading" as const)
          : ("ready" as const),
    retry: () => {
      if (account.status === "unreachable") account.retry();
      void classes.refetch();
      void quizzes.refetch();
    },
  };
}
export type LiveLists = ReturnType<typeof useLiveLists>;

/** Runs one change, says if it failed, and brings every list up to date. */
export function useAction() {
  const queries = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** Null means it failed, and `error` says why. */
  const run = async <T>(work: () => Promise<T>): Promise<{ value: T } | null> => {
    setBusy(true);
    setError("");
    try {
      const value = await work();
      await queries.invalidateQueries({ queryKey: ["live"] });
      return { value };
    } catch (caught) {
      setError(friendly({ message: caught instanceof Error ? caught.message : "" }));
      return null;
    } finally {
      setBusy(false);
    }
  };
  return { run, busy, error, setError };
}
