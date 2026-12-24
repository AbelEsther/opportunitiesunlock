import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { campusTopics, nextPlace, places } from "@/lib/games/campus";
import { faces } from "@/lib/games/data";
import { bestPoints, mark, mixedOrder, pick, show } from "@/lib/games/rules";
import words from "@/lib/games/words.json";
import { subjects } from "@/lib/study/subjects";

describe("ranked games", () => {
  it("does not reward guessing in Beat Your Best", () => {
    expect(bestPoints(10, 0)).toBe(100);
    expect(bestPoints(10, 2)).toBe(92);
    // One in four right, which is what guessing gives.
    expect(bestPoints(5, 15)).toBe(0);
    expect(bestPoints(0, 3)).toBe(0);
  });

  it("finds enough short questions in every subject, without repeats", async () => {
    for (const subject of subjects) {
      const { questions } = await subject.load();
      const chosen = pick(questions, 20, { short: true });
      expect(chosen, subject.name).toHaveLength(20);
      expect(new Set(chosen.map(({ id }) => id)).size).toBe(20);
      expect(chosen.every(({ passage }) => !passage)).toBe(true);
    }
  });

  it("leaves questions the student met lately until last", async () => {
    const { questions } = await subjects[1]!.load();
    const first = pick(questions, 20);
    const next = pick(questions, 20, { recent: new Set(first.map(({ id }) => id)) });
    expect(next.filter((question) => first.includes(question))).toHaveLength(0);
  });

  it("has the same campus as the database, and enough questions for every place", async () => {
    const sql = readFileSync("docs/database/campus-and-teams.sql", "utf8");
    const rows = places
      .slice(1)
      .map((p, i) => `(${i + 1}, '${p.id}', ${p.whole}, ${p.count}, ${p.pass}, ${p.minutes})`);
    for (const row of rows) expect(sql).toContain(row);
    const topicPlaces = places.filter(({ whole, count }) => !whole && count).length;
    for (const subject of subjects) {
      const { questions } = await subject.load();
      const topics = campusTopics(subject.topics);
      expect(topics.length, subject.name).toBeGreaterThanOrEqual(topicPlaces);
      for (const topic of topics)
        expect(pick(questions, 10, { topics: [topic] }), topic).toHaveLength(10);
    }
  });

  it("opens places in order", () => {
    expect(nextPlace([])?.id).toBe("library");
    expect(nextPlace(["library"])?.id).toBe("cafeteria");
    expect(nextPlace(places.map(({ id }) => id))).toBeNull();
  });

  it("never tells the browser which option is right, and marks by place", async () => {
    const { questions } = await subjects[1]!.load();
    const question = questions[0]!;
    const order = mixedOrder();
    expect(Object.keys(show(question, order)).sort()).toEqual(["options", "prompt"]);
    const marked = mark(question, order, order.indexOf(0));
    expect(marked.chosen).toBe(marked.right);
    expect(marked.options[marked.right]).toBe(question.options[0]);
  });

  it("keeps marking on the server", () => {
    // Hidden behind a helper, the build would put these in the browser.
    const source = readFileSync("src/lib/games/play.functions.ts", "utf8");
    const made = source.match(/export const \w+ = createServerFn\(\{ method: "POST" \}\)/g) ?? [];
    expect(made).toHaveLength(source.match(/export const/g)!.length);
    expect(source.match(/\.middleware\(\[requireSupabaseAuth\]\)/g)).toHaveLength(made.length);
  });

  it("has the same nickname lists as the database, and a picture for each avatar", () => {
    const sql = readFileSync("docs/database/campus-and-teams.sql", "utf8");
    for (const [name, list] of Object.entries(words)) {
      const found = new RegExp(`'${name}' then array\\[([^\\]]+)\\]`).exec(sql)?.[1];
      expect(found?.split(",").map((word) => word.slice(1, -1))).toEqual(list);
      expect(new Set(list).size).toBe(list.length);
    }
    expect(Object.keys(faces).sort()).toEqual([...words.avatar].sort());
  });
});
