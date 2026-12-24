import { supabase } from "@/integrations/supabase/client";
import { joiningAs } from "@/lib/account/joining";
import { call } from "@/lib/study/sync";
import type { Enums } from "@/integrations/supabase/types";

/**
 * One email has one type of account. The database allows only one role for each person. An administrator, here
 * or of a school, can be a mentor beside it (docs/database/admin-mentors.sql).
 */
export const kinds = ["student", "mentor", "school", "admin"] as const;
export type Kind = Enums<"app_role">;

export const kindName: Record<Kind, string> = {
  student: "student",
  mentor: "mentor",
  school: "school",
  admin: "administrator",
};

/** Administrators come first, so an old account with two roles is never treated as a student. */
export const mainKind = (roles: readonly Kind[]): Kind | null =>
  roles.includes("admin") ? "admin" : (roles[0] ?? null);

/** Why this account cannot log in here, or null if it can. A new account has no type yet. */
export function wrongKind(wanted: Kind, actual: Kind | null) {
  if (actual === wanted) return null;
  // They share one log in, called Admin.
  if (wanted === "school" && actual === "admin") return null;
  if (actual === null) {
    return wanted === "admin" ? "This email does not have an administrator account." : null;
  }
  const a = (kind: Kind) => `${kind === "admin" ? "an" : "a"} ${kindName[kind]}`;
  const where =
    actual === "admin" || actual === "school"
      ? "Choose Admin to log in"
      : `Choose ${kindName[actual].replace(/^./, (letter) => letter.toUpperCase())} to log in`;
  return `This email has ${a(actual)} account, so it cannot log in as ${wanted === "school" || wanted === "admin" ? "an admin" : a(wanted)}. ${where}, or use a different email.`;
}

const startPage = {
  student: "/dashboard",
  mentor: "/become-a-mentor",
  school: "/admin-registration",
};

/**
 * Runs straight after someone logs in. It logs them out again if they chose the wrong type.
 * This only guides people: what an account can see always depends on its role in the database.
 */
export async function enterAs(
  wanted: Kind | undefined,
): Promise<{ to: string; error?: never } | { to?: never; error: string }> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  const meant = joiningAs(data.session?.user.user_metadata);
  if (!id) return { error: "Log in to continue." };
  const roles = await supabase.from("user_roles").select("role").eq("user_id", id);
  const actual = mainKind(roles.data?.map(({ role }) => role) ?? []);
  const { data: beside } =
    wanted === "mentor" && (actual === "admin" || actual === "school")
      ? await supabase.from("mentors").select("status").eq("user_id", id).maybeSingle()
      : { data: null };
  // Someone who is both goes straight to their mentoring.
  if (beside?.status === "approved") return { to: "/dashboard" };
  const problem = roles.error
    ? "We could not check your account. Check your internet and try again."
    : wanted
      ? wrongKind(wanted, actual)
      : null;
  if (problem) {
    await supabase.auth.signOut({ scope: "local" });
    return { error: problem };
  }
  if (actual === "admin") return { to: "/admin" };
  // Student is the first choice on the log in page, so what they said when they joined counts for more.
  if (!actual && meant && (!wanted || wanted === "student")) return { to: startPage[meant] };
  if (!actual && wanted === "school") {
    // Someone who was invited to be an admin has no school of their own to register.
    const [ours, theirs] = await Promise.all([
      call<{ invited_by: string | null } | null>("admin_access").catch(() => null),
      call<unknown>("my_school_admin_invite").catch(() => null),
    ]);
    if (ours?.invited_by || theirs) return { to: "/dashboard" };
  }
  return { to: actual || !wanted || wanted === "admin" ? "/dashboard" : startPage[wanted] };
}
