import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";
import { readUse, type TutorUse } from "@/lib/tutor/use";

type Asker = { userId: string; supabase: SupabaseClient<Database> };

/** In docs/database/super-admin.sql, and not yet in the generated types. */
const rules = ({ supabase }: Asker) =>
  supabase as unknown as {
    rpc: (
      name: string,
      args: Record<string, unknown>,
    ) => PromiseLike<{ error: { message: string; code?: string } | null }>;
  };

/** The database decides who is an administrator, on every request. */
async function isAdmin({ userId, supabase }: Asker) {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) throw error;
  return data === true;
}

export async function removeAccount(
  asker: Asker,
  id: string,
): Promise<{ error: { message: string } | null }> {
  const fail = (message: string) => ({ error: { message } });
  if (!(await isAdmin(asker))) return fail("Administrator access required.");
  const roles = await supabaseAdmin.from("user_roles").select("role").eq("user_id", id);
  if (roles.error) throw roles.error;
  if (id === asker.userId || roles.data.some(({ role }) => role === "admin")) {
    return fail("Administrator accounts cannot be deleted here.");
  }
  // Records the deletion, and stops an ordinary administrator deleting many accounts in a day.
  const allowed = await rules(asker).rpc("admin_before_delete", { p_user: id });
  if (allowed.error && allowed.error.code !== "PGRST202") {
    return fail(
      /DELETE_LIMIT/.test(allowed.error.message)
        ? "You have deleted 10 accounts today, which is the most an administrator can. Ask the Super Admin."
        : "You cannot delete this account.",
    );
  }
  // Classes they were going to teach are cancelled first, so students are told and do not wait.
  const classes = await supabaseAdmin
    .from("live_classes")
    .select("id")
    .or(`teacher_id.eq.${id},host_id.eq.${id}`)
    .eq("cancelled", false)
    .gt("starts_at", new Date().toISOString());
  if (classes.error) throw classes.error;
  for (const item of classes.data) {
    const { error } = await asker.supabase.rpc("live_cancel_class", { p_id: item.id });
    if (error) throw error;
  }
  // Everything that belongs to the account goes with it: the tables are linked for this.
  const { error } = await supabaseAdmin.auth.admin.deleteUser(id);
  if (error) {
    console.error("[admin] An account was not deleted", error.message);
    await rules(asker).rpc("admin_delete_failed", { p_user: id });
    return fail("We could not delete this account. Try again.");
  }
  return { error: null };
}

export async function tutorUse(asker: Asker): Promise<({ id: string } & TutorUse)[]> {
  if (!(await isAdmin(asker))) return [];
  const rows: ({ id: string } & TutorUse)[] = [];
  for (let page = 1; ; page += 1) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    for (const user of data.users) {
      const use = readUse(user.app_metadata["tutor"]);
      if (use) rows.push({ id: user.id, ...use });
    }
    if (data.users.length < 1000) return rows;
  }
}

/** The same for a mentor, about the students linked with them. The database decides which students they may read. */
export async function menteeTutorUse({
  userId,
  supabase,
}: Asker): Promise<({ id: string } & TutorUse)[]> {
  const active = await supabase.rpc("is_active_mentor", { _user_id: userId });
  if (active.error) throw active.error;
  if (!active.data) return [];
  const students = await supabase
    .from("students")
    .select("user_id")
    .eq("mentor_id", userId)
    .limit(200);
  if (students.error) throw students.error;
  const rows = await Promise.all(
    students.data.map(async ({ user_id }) => {
      const { data, error } = await supabaseAdmin.auth.admin.getUserById(user_id);
      if (error) throw error;
      const use = readUse(data.user.app_metadata["tutor"]);
      return use ? [{ id: user_id, ...use }] : [];
    }),
  );
  return rows.flat();
}
