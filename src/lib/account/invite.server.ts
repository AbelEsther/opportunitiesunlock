import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";

type Asker = { userId: string; supabase: SupabaseClient<Database> };
export type InviteTo = { kind: "school"; school: string } | { kind: "admin"; email: string };
/** `invite` is for someone new, who then chooses a password. `login` is a login link, for an email that has a login already. */
export type InviteSent = { sent: "invite" | "login" } | { problem: "limit" | "none" | "failed" };

async function isAdmin({ userId, supabase }: Asker) {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) throw error;
  return data === true;
}

/**
 * The address always comes from an invitation in the database that this person may manage. So nobody
 * can use this to send email to an address of their choice.
 */
async function addressFor(asker: Asker, to: InviteTo): Promise<string | null> {
  const admin = await isAdmin(asker);
  if (to.kind === "admin") {
    if (!admin) return null;
    const { data, error } = await supabaseAdmin
      .from("admin_invites")
      .select("email")
      .eq("email", to.email.trim().toLowerCase())
      .eq("status", "approved")
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();
    if (error) throw error;
    return data?.email ?? null;
  }
  if (!admin) {
    const own = await supabaseAdmin
      .from("schools")
      .select("id")
      .eq("id", to.school)
      .eq("owner_id", asker.userId)
      .eq("status", "active")
      .maybeSingle();
    if (own.error) throw own.error;
    if (!own.data) return null;
  }
  const { data, error } = await supabaseAdmin
    .from("school_admin_invites")
    .select("email")
    .eq("school_id", to.school)
    .maybeSingle();
  if (error) throw error;
  return data?.email ?? null;
}

const isLimit = (error: { status?: number | undefined; code?: string | undefined }) =>
  error.status === 429 || /rate_limit/.test(error.code ?? "");

/** Sent by the login service, with its own invitation email. */
export async function emailInvitation(
  asker: Asker,
  to: InviteTo,
  origin: string,
): Promise<InviteSent> {
  try {
    const email = await addressFor(asker, to);
    if (!email) return { problem: "none" };
    const invited = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${origin}/welcome`,
    });
    if (!invited.error) return { sent: "invite" };
    if (isLimit(invited.error)) return { problem: "limit" };
    if (invited.error.code !== "email_exists" && !/already/i.test(invited.error.message))
      throw invited.error;
    // They have a login, but no type of account yet: the invitation is refused for anyone who has one.
    const login = await supabaseAdmin.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: `${origin}/dashboard` },
    });
    if (!login.error) return { sent: "login" };
    if (isLimit(login.error)) return { problem: "limit" };
    throw login.error;
  } catch (error) {
    console.error("[invite]", error instanceof Error ? error.message : "failed");
    return { problem: "failed" };
  }
}
