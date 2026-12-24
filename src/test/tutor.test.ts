import { beforeEach, describe, expect, it, vi } from "vitest";

import { READING_TOPIC } from "@/lib/jamb/reading-text";
import { explainPrompt, followUpPrompt } from "@/lib/tutor/prompts";
import { DAILY_LIMIT, explanation, MAX_MATERIAL, quiz } from "@/lib/tutor/schema";
import { cleanSvg } from "@/lib/tutor/picture";
import { answer } from "@/lib/tutor/schema";
import { pickSections, splitParts } from "@/lib/tutor/files";
import { lastWeek, nextUse, readUse } from "@/lib/tutor/use";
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
                  : consent === "review"
                    ? { consent_status: "not_required", review_status: "pending" }
                    : { consent_status: consent, review_status: "approved" },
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
    ["review", false, "review"],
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

  it("does not answer administrators, because the tutor is only for students", async () => {
    vi.stubGlobal("fetch", reply(good));
    expect(await run(account(null, false, true))).toEqual({ ok: false, problem: "no_account" });
    expect(fetch).not.toHaveBeenCalled();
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

  it("gets our notes on the reading text only when the lesson is about it", () => {
    const lesson = {
      subject: "Use of English",
      style: "Simple",
      example: "Football",
      material: null,
    } as const;
    const book = explainPrompt({ ...lesson, topic: READING_TOPIC });
    expect(book.system).toContain('"Wounds to Wings" by Samuel Adekoya');
    expect(book.system).toContain("Never guess or add a detail");
    expect(book.system + book.user).not.toContain("${");
    expect(book.user).toContain("Chapter 11, Collision");
    expect(explainPrompt({ ...lesson, topic: "Tenses" }).user).not.toContain("Chapter 11");
    const ask = (question: string) =>
      followUpPrompt({ ...lesson, topic: "Tenses", summary: "s", turns: [], question }).user;
    expect(ask("Why did Jerry join a gang?")).toContain("Chapter 11");
    expect(ask("What is the past perfect?")).not.toContain("Chapter 11");
  });
});

describe("Tutor use, for administrators", () => {
  const now = new Date("2026-12-23T12:00:00Z");
  it("keeps a count for each day, and still reads older records", () => {
    const first = nextUse({ day: "2026-12-20", used: 4 }, 1, 1, now);
    expect(first).toMatchObject({ used: 1, days: { "2026-12-20": 4, "2026-12-23": 1 } });
    expect(lastWeek(readUse(first)!, now)).toBe(5);
    expect(lastWeek(readUse({ day: "2026-12-16", used: 9 })!, now)).toBe(0);
  });
  it("gives a failed request back, and keeps two weeks", () => {
    expect(readUse(nextUse(undefined, 0, -1, now))).toBeNull();
    const days = Object.fromEntries(
      Array.from({ length: 14 }, (_, i) => [`2026-12-${String(i + 1).padStart(2, "0")}`, 1]),
    );
    const next = nextUse({ days }, 1, 1, now);
    expect(Object.keys(next.days)).toHaveLength(14);
    expect(next.days).not.toHaveProperty("2026-12-01");
  });
});

describe("Diagrams from the tutor", () => {
  const draw = (inside: string) =>
    `<svg viewBox='0 0 400 300' width='9' height="9">${inside}</svg>`;

  it("keeps an ordinary drawing, and lets it fill its space", () => {
    const svg = cleanSvg(
      draw(
        "<defs><marker id='a'/></defs><line x1='1' marker-end='url(#a)'/><text>P & Q &lt; 2</text>",
      ),
    );
    expect(svg).toContain("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox='0 0 400 300'>");
    expect(svg).toContain("P &amp; Q &lt; 2");
    expect(cleanSvg("```svg\n" + draw("<circle r='4'/>") + "\n```")).toMatch(/^<svg .*<\/svg>$/);
  });

  it.each([
    "<script>alert(1)</script>",
    "<circle r='4' onload='x()'/>",
    "<image href='https://example.com/a.png'/>",
    "<foreignObject><p>Hi</p></foreignObject>",
    "<a xlink:href='https://example.com'><text>Hi</text></a>",
    "<rect fill='url(https://example.com/a)'/>",
    "<style>@import 'x'</style>",
    "<!-- note -->",
  ])("refuses %s", (inside) => expect(cleanSvg(draw(inside))).toBeNull());

  it("refuses one that is too long, unfinished or without a size", () => {
    expect(cleanSvg(draw("<circle r='4'/>".repeat(2000)))).toBeNull();
    expect(cleanSvg("<svg viewBox='0 0 4 3'><circle")).toBeNull();
    expect(cleanSvg("<svg width='4'></svg>")).toBeNull();
  });

  it("never loses an answer because of its drawing", () => {
    const read = (picture: unknown) =>
      answer.parse({ answer: ["Yes."], from: "general", refs: [], picture }).picture;
    expect(read(null)).toBeNull();
    expect(answer.parse({ answer: ["Yes."], from: "general", refs: [] }).picture).toBeNull();
    expect(read({ title: "Atom", alt: "An atom", svg: "<b>" })).toBe("failed");
    expect(read("a drawing")).toBe("failed");
    expect(read({ title: "Atom", alt: "An atom", svg: draw("<circle r='4'/>") })).toMatchObject({
      title: "Atom",
    });
  });
});
