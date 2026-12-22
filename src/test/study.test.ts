import { beforeEach, describe, expect, it } from "vitest";

import { carryForward, findNeeds, makePlan, slotTime, type Setup } from "@/lib/study/plan";
import { isCorrect, markTest, startQuiz, startTest, type Session } from "@/lib/study/session";
import { ENGLISH, loadBank, subjects } from "@/lib/study/subjects";

const chosen = [ENGLISH, "Mathematics", "Physics", "Chemistry"];
const setup: Setup = {
  subjects: chosen,
  confidence: {},
  days: [1, 3, 5],
  hours: 2,
  startTime: "16:30",
  examDate: null,
};
const monday = new Date(2027, 0, 4, 9);
const bank = await loadBank(subjects.map((subject) => subject.name));
const readiness = () =>
  startTest(
    "readiness",
    bank,
    chosen.map((subject) => ({ subject, count: 10 })),
    30,
    {},
  );

/** Answers every question correctly, except in the subjects listed. */
const answer = (session: Session, wrong: string[] = []): Session => ({
  ...session,
  answers: session.items.map((item) =>
    item.order.findIndex((option) => (wrong.includes(item.subject) ? option === 1 : option === 0)),
  ),
});

describe("Tests", () => {
  it("asks 10 different questions in each of the four subjects", () => {
    const session = readiness();
    expect(session.items).toHaveLength(40);
    expect(new Set(session.items.map((item) => item.id)).size).toBe(40);
    for (const subject of chosen) {
      expect(session.items.filter((item) => item.subject === subject)).toHaveLength(10);
    }
  });

  it.each(subjects.map((subject) => [subject.name, subject.questions] as const))(
    "gives a full practice session in %s",
    (subject, count) => {
      const session = startTest("practice", bank, [{ subject, count }], 40, {});
      expect(session.items).toHaveLength(count);
      expect(count).toBe(subject === ENGLISH ? 60 : 40);
    },
  );

  it("marks correctly whatever order the options appear in", () => {
    const session = readiness();
    expect(markTest(answer(session), bank, "").right).toBe(40);
    expect(markTest(answer(session, ["Physics"]), bank, "").right).toBe(30);
    expect(markTest(session, bank, "").right).toBe(0);
    const places = session.items.map((item) => item.order.indexOf(0));
    expect(new Set(places).size).toBe(4);
    expect(session.items.every((item) => isCorrect(item, item.order.indexOf(0)))).toBe(true);
  });

  it("uses unseen questions before repeating any", () => {
    const ask = [{ subject: "Mathematics", count: 40 }];
    const first = startTest("practice", bank, ask, 27, {});
    const seen = Object.fromEntries(first.items.map((item) => [item.id, 1]));
    const second = startTest("practice", bank, ask, 27, seen);
    expect(second.items.some((item) => seen[item.id])).toBe(false);
  });

  it("keeps questions on one passage together", () => {
    const session = startTest("practice", bank, [{ subject: ENGLISH, count: 60 }], 40, {});
    const passages = session.items.map(
      (item) => bank[ENGLISH]?.find((question) => question.id === item.id)?.passage ?? "",
    );
    const runs = passages.filter((passage, i) => passage && passage !== passages[i - 1]);
    expect(runs).toHaveLength(new Set(runs).size);
  });

  it("takes weekly quiz questions only from that week's topics", () => {
    const topics = [
      { subject: "Physics", topic: "Motion" },
      { subject: "Mathematics", topic: "Algebra" },
    ];
    const result = markTest(startQuiz(1, bank, topics, 20, 15, {}), bank, "");
    expect(result.total).toBe(20);
    expect(result.topics.map((t) => t.topic).sort()).toEqual(["Algebra", "Motion"]);
  });
});

describe("Study plan", () => {
  let result: ReturnType<typeof markTest>;
  beforeEach(() => {
    result = markTest(answer(readiness(), ["Physics"]), bank, "");
  });

  it("uses only the chosen days and gives a weak subject the most time", () => {
    const plan = makePlan(setup, findNeeds(setup, result), monday);
    expect(plan.weeks).toBe(8);
    expect(plan.slots).toHaveLength(8 * 3 * 2);
    expect(
      plan.slots.every((slot) => setup.days.includes(new Date(`${slot.date}T12:00`).getDay())),
    ).toBe(true);
    const time = (subject: string) => plan.slots.filter((s) => s.subject === subject).length;
    for (const subject of chosen) {
      expect(time(subject)).toBeGreaterThan(0);
      if (subject !== "Physics") expect(time("Physics")).toBeGreaterThan(time(subject));
    }
  });

  it("includes all four subjects in the first week", () => {
    const plan = makePlan(setup, findNeeds(setup, result), monday);
    const first = plan.slots.filter((slot) => slot.week === 1);
    expect(new Set(first.map((slot) => slot.subject)).size).toBe(4);
  });

  it("stops before the exam", () => {
    const plan = makePlan({ ...setup, examDate: "2027-01-20" }, findNeeds(setup, result), monday);
    expect(plan.slots.every((slot) => slot.date < "2027-01-20")).toBe(true);
    expect(plan.weeks).toBe(3);
  });

  it("brings weak quiz topics into the next week without touching finished sessions", () => {
    const plan = makePlan(setup, findNeeds(setup, result), monday);
    const weekTwo = plan.slots.filter((slot) => slot.week === 2);
    const done = { ...plan, slots: plan.slots.map((s) => ({ ...s, done: s === weekTwo[5] })) };
    const weak = { subject: "Chemistry", topic: "Not in week two" };
    const next = carryForward(done, 1, [weak]);
    const added = next.slots.filter((slot) => slot.topic === weak.topic);
    expect(added.map((slot) => slot.week)).toEqual([2]);
    expect(next.slots.find((slot) => slot.done)?.topic).toBe(weekTwo[5]?.topic);
  });

  it("times sessions one after another", () => {
    expect([slotTime(setup, 0), slotTime(setup, 1)]).toEqual(["4:30 pm", "5:30 pm"]);
  });
});

describe("every test is random", () => {
  const start = (seen: Record<string, number>) =>
    startTest("practice", bank, [{ subject: "Government", count: 40 }], 27, seen);
  const ids = (session: Session) => session.items.map(({ id }) => id);

  it("gives different questions, in a different order, with the answers moved around", () => {
    const [a, b] = [start({}), start({})];
    expect(new Set([...ids(a), ...ids(b)]).size).toBeGreaterThan(65);
    const places = new Set(a.items.map(({ order }) => order.indexOf(0)));
    expect(places.size).toBe(4);
  });

  it("repeats nothing until the student has seen every question in a topic", () => {
    const seen: Record<string, number> = {};
    for (let round = 0; round < 25; round += 1) {
      for (const id of ids(start(seen))) {
        expect(seen[id]).toBeUndefined();
        seen[id] = 1;
      }
    }
    expect(Object.keys(seen)).toHaveLength(1000);
  });
});
