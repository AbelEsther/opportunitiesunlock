import { beforeEach, describe, expect, it, vi } from "vitest";

import { removeAccount, tutorUse } from "@/lib/account/admin.server";

const deleteUser = vi.fn(async () => ({ error: null }));
const listUsers = vi.fn(async () => ({ data: { users: [] }, error: null }));
let targetRoles: { role: string }[] = [];
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      const rows = { data: table === "user_roles" ? targetRoles : [], error: null };
      const query = {
        select: () => query,
        or: () => query,
        eq: () => (table === "user_roles" ? rows : query),
        gt: () => rows,
      };
      return query;
    },
    auth: { admin: { deleteUser: () => deleteUser(), listUsers: () => listUsers() } },
  },
}));
const asker = (admin: boolean) => ({
  userId: "me",
  supabase: { rpc: async () => ({ data: admin, error: null }) } as never,
});

describe("Deleting an account", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    targetRoles = [{ role: "student" }];
  });
  it("works for an administrator", async () => {
    expect(await removeAccount(asker(true), "s1")).toEqual({ error: null });
    expect(deleteUser).toHaveBeenCalledOnce();
  });
  it("refuses everyone else, and shows them nobody's tutor use", async () => {
    expect((await removeAccount(asker(false), "s1")).error).not.toBeNull();
    expect(await tutorUse(asker(false))).toEqual([]);
    expect(listUsers).not.toHaveBeenCalled();
    expect(deleteUser).not.toHaveBeenCalled();
  });
  it("never deletes an administrator, or the person asking", async () => {
    expect((await removeAccount(asker(true), "me")).error).not.toBeNull();
    targetRoles = [{ role: "admin" }];
    expect((await removeAccount(asker(true), "other")).error).not.toBeNull();
    expect(deleteUser).not.toHaveBeenCalled();
  });
});
