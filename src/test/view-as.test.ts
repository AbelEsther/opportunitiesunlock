import { describe, expect, it } from "vitest";

import { answerFor, views } from "@/lib/account/view-as";

const base = "https://x.supabase.co";
const ask = (path: string, method = "POST") => answerFor("student", base + path, method);

describe("the Super Admin viewing as someone else", () => {
  it("answers what a new account would read", async () => {
    expect(await ask("/rest/v1/rpc/my_messages")?.json()).toEqual([]);
    for (const view of views)
      expect(await answerFor(view, `${base}/rest/v1/students?select=*`, "GET")?.json()).toEqual([]);
    const access = await answerFor("admin", `${base}/rest/v1/rpc/admin_access`, "POST")?.json();
    expect(access).toMatchObject({ super: false, two_factor_ok: true });
  });
  it("stops everything that could change something, and anything it does not know", async () => {
    for (const [path, method] of [
      ["/rest/v1/rpc/submit_quiz", "POST"],
      ["/rest/v1/rpc/admin_set_suspended", "POST"],
      ["/rest/v1/rpc/something_new", "POST"],
      ["/rest/v1/rpc/toString", "POST"],
      ["/rest/v1/study_results", "POST"],
      ["/rest/v1/students?user_id=eq.1", "PATCH"],
      ["/rest/v1/students?user_id=eq.1", "DELETE"],
      ["/_serverFn/abc", "GET"],
      ["/_serverFn/abc", "POST"],
      ["/auth/v1/user", "PUT"],
      ["/auth/v1/recover", "POST"],
      ["/auth/v1/factors/1", "DELETE"],
      ["/storage/v1/object/x", "POST"],
    ] as const) {
      const answer = ask(path, method);
      expect(answer?.status, path).toBe(400);
      expect(await answer?.json()).toMatchObject({ message: "VIEW_ONLY" });
    }
  });
  it("lets the login stay open, and pages and pictures load", () => {
    expect(ask("/auth/v1/token?grant_type=refresh_token")).toBeNull();
    expect(ask("/auth/v1/user", "GET")).toBeNull();
    expect(ask("/auth/v1/logout")).toBeNull();
    expect(ask("/assets/index.js", "GET")).toBeNull();
  });
});
