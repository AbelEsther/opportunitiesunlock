import { beforeEach, describe, expect, it, vi } from "vitest";

import { explainPrompt } from "@/lib/tutor/prompts";
import { DAILY_LIMIT, explanation, MAX_MATERIAL, quiz } from "@/lib/tutor/schema";
import { pickSections, splitParts } from "@/lib/tutor/files";
import { realRefs, tutorRequest } from "@/lib/tutor/tutor.server";

let metadata: Record<string, unknown> = {};
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    auth: {
      admin: {
        getUserById: async () => ({ data: { user: { app_metadata: metadata } }, error: null }),
        updateUserById: async (_: string, change: { app_metadata: Record<string, unknown> }) => {
          metadata = { ...metadata, ...change.app_metadata };
          return { error: null };
        },
      },
    },
  },
}));

const good = {
  status: "ok",
  summary: "Osmosis is the movement of water.",
  explanation: ["Water moves."],
  example: { title: "A cell", steps: ["Water enters."] },
  keyPoints: ["Water moves."],
  mistakes: ["Mixing it up with diffusion."],
  from: "material",
  refs: ["Page 2", "Page 99"],
};
const account = (consent: string | null, suspended = false, admin = false) => ({
  userId: "u1",
  supabase: {
    rpc: async () => ({ data: admin, error: null }),
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            error: null,
            data:
              table === "profiles"
                ? { suspended }
                : consent === null
                  ? null
                  : { consent_status: consent },
          }),
        }),
      }),
    }),
  } as never,
});
const reply = (body: unknown, status = 200) =>
  vi.fn(async () =>
    Response.json({ choices: [{ message: { content: JSON.stringify(body) } }] }, { status }),
  );
const run = (who = account("not_required")) =>
  tutorRequest(who, { system: "s", user: "u" }, explanation);
const used = () => (metadata["tutor"] as { used: number } | undefined)?.used ?? 0;

beforeEach(() => {
  metadata = {};
  vi.stubEnv("LOVABLE_API_KEY", "test");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("Tutor access and limits", () => {
  it.each([
    ["pending", false, "consent"],
    ["not_required", true, "suspended"],
    [null, false, "no_account"],
  ] as const)("turns away consent %s, suspended %s", async (consent, suspended, problem) => {
    const fetch = reply(good);
    vi.stubGlobal("fetch", fetch);
    expect(await run(account(consent, suspended))).toEqual({ ok: false, problem });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("answers students with consent and counts the request", async () => {
    vi.stubGlobal("fetch", reply(good));
    expect(await run(account("received"))).toMatchObject({ ok: true, left: DAILY_LIMIT - 1 });
  });

  it("answers administrators, with the same daily limit, unless they are suspended", async () => {
    vi.stubGlobal("fetch", reply(good));
    expect(await run(account(null, false, true))).toMatchObject({
      ok: true,
      left: DAILY_LIMIT - 1,
    });
    expect(await run(account(null, true, true))).toEqual({ ok: false, problem: "suspended" });
  });

  it("stops at the daily limit without calling the AI", async () => {
    const fetch = reply(good);
    vi.stubGlobal("fetch", fetch);
    for (let i = 0; i < DAILY_LIMIT; i += 1) await run();
    expect(await run()).toEqual({ ok: false, problem: "limit" });
    expect(fetch).toHaveBeenCalledTimes(DAILY_LIMIT);
  });

  it.each([
    [402, good, "credits"],
    [429, good, "busy"],
    [500, good, "failed"],
    [200, { ...good, summary: "" }, "failed"],
  ] as const)(
    "does not charge the student when the AI replies %s",
    async (status, body, problem) => {
      vi.stubGlobal("fetch", reply(body, status));
      expect(await run()).toEqual({ ok: false, problem });
      expect(used()).toBe(0);
    },
  );

  it.each(["support", "off_topic"] as const)("passes on %s", async (status) => {
    vi.stubGlobal("fetch", reply({ status }));
    expect(await run()).toEqual({ ok: false, problem: status });
  });

  it("says so when the AI is not set up", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "");
    expect(await run()).toEqual({ ok: false, problem: "not_ready" });
  });
});

describe("Student material", () => {
  it("shows only references that really exist", async () => {
    vi.stubGlobal("fetch", reply(good));
    const checked = realRefs(await run(), [{ label: "Page 1" }, { label: "Page 2" }]);
    expect(checked).toMatchObject({ data: { refs: ["Page 2"], from: "material" } });
    expect(realRefs(await run(), [])).toMatchObject({ data: { refs: [], from: "general" } });
  });

  it("sends the best matching pages and says when it is only part of a file", () => {
    const pages = Array.from({ length: 30 }, (_, i) => ({
      label: `Page ${i + 1}`,
      text: `${i === 24 ? "photosynthesis chlorophyll " : ""}${"filler ".repeat(400)}`,
    }));
    const picked = pickSections(pages, "Explain photosynthesis");
    expect(picked.partial).toBe(true);
    expect(picked.sections.some(({ label }) => label === "Page 25")).toBe(true);
    const size = picked.sections.reduce((sum, { text }) => sum + text.length, 0);
    expect(size).toBeLessThanOrEqual(MAX_MATERIAL);
    expect(pickSections(pages.slice(0, 2), "x").partial).toBe(false);
    expect(
      explainPrompt({
        subject: "Biology",
        topic: "Cells",
        style: "Simple",
        example: "Football",
        material: picked,
      }).user,
    ).toContain("[Page 25]");
  });

  it("splits long Word files into numbered parts", () => {
    expect(splitParts(["a".repeat(1500), "b".repeat(1500)]).map((p) => p.label)).toEqual([
      "Part 1",
      "Part 2",
    ]);
  });

  it("refuses a quiz without exactly five questions", () => {
    const item = { question: "q", correct: "a", wrong: ["b", "c", "d"], why: "w" };
    expect(quiz.safeParse({ questions: Array(5).fill(item) }).success).toBe(true);
    expect(quiz.safeParse({ questions: Array(4).fill(item) }).success).toBe(false);
  });

  it("is told not to invent the story of the reading text", () => {
    const { system } = explainPrompt({
      subject: "Use of English",
      topic: "Wounds to Wings",
      style: "Simple",
      example: "Football",
      material: null,
    });
    expect(system).toContain('"Wounds to Wings" by Samuel Adekoya. You have not read it.');
    expect(system).not.toContain("${");
  });
});
