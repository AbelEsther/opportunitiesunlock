import type { Question } from "../types";

/** [question, correct answer, three wrong answers, why the correct answer is right] */
export type Row = readonly [string, string, string, string, string, string];

/** A short, stable id, so a saved test still finds its questions if the list is reordered. */
function idFor(text: string) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function written(
  prefix: string,
  topic: string,
  rows: readonly Row[],
  passage?: string,
): Question[] {
  return rows.map(([prompt, correct, a, b, c, why]) => {
    const id = `${prefix}-${idFor(topic + prompt)}`;
    return {
      id,
      topic,
      kind: id,
      prompt,
      ...(passage ? { passage } : {}),
      options: [correct, a, b, c],
      why,
    };
  });
}

/**
 * [question, correct answer, three wrong answers], and then the id if the question was corrected later.
 * Keep that id: saved tests, duels and scores find the question by it.
 */
type PastRow = string[];

/**
 * Questions from past JAMB papers, by topic. Their answers were checked one by one, because many
 * printed answer keys are wrong. Check any new ones the same way before adding them.
 * `worked` marks papers that came without a key: we worked those answers out ourselves.
 */
export function past(
  prefix: string,
  topics: Record<string, PastRow[]>,
  {
    worked = false,
    why = {},
  }: {
    worked?: boolean;
    /** Why each answer is right, by the last part of the id. */
    why?: Record<string, string>;
  } = {},
): Question[] {
  return Object.entries(topics).flatMap(([topic, rows]) =>
    rows.flatMap(([prompt, correct, a, b, c, kept]) => {
      if (!prompt || !correct || !a || !b || !c) return [];
      const key = kept ?? idFor(topic + prompt + correct);
      const id = `${prefix}-past-${key}`;
      const reason = why[key];
      return [
        {
          id,
          topic,
          kind: id,
          past: true as const,
          ...(worked ? { worked: true as const } : {}),
          prompt,
          options: [correct, a, b, c],
          ...(reason ? { why: reason } : {}),
        },
      ];
    }),
  );
}

/** The same numbers every time, so generated questions keep their ids between visits. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Draw = {
  /** A whole number from low to high, both included. */
  int: (low: number, high: number) => number;
  pick: <T extends readonly unknown[]>(items: T) => T[number];
};

export type Template = {
  topic: string;
  kind: string;
  make: (draw: Draw) => {
    prompt: string;
    correct: string;
    wrong: string[];
    why: string;
  };
};

export function show(value: number) {
  return String(Math.round(value * 1000) / 1000).replace("-", "−");
}

/** Three wrong numbers: likely slips first, then near misses if any slip equals the answer. */
export function near(answer: number, slips: number[], unit = "") {
  const seen = new Set([show(answer)]);
  const step = Number.isInteger(answer) ? 1 : 0.1;
  const spares = [1, 2, 3, 4, 5, 6].map((n) => answer + n * step);
  const wrong: string[] = [];
  for (const value of [...slips, ...spares]) {
    const text = show(value);
    if (wrong.length === 3) break;
    if (!Number.isFinite(value) || seen.has(text)) continue;
    seen.add(text);
    wrong.push(text + unit);
  }
  return { correct: show(answer) + unit, wrong };
}

export function generated(prefix: string, templates: readonly Template[], each = 12): Question[] {
  return templates.flatMap((template, index) => {
    const random = seeded(index * 7919 + 17);
    const draw: Draw = {
      int: (low, high) => low + Math.floor(random() * (high - low + 1)),
      pick: (items) => items[Math.floor(random() * items.length)],
    };
    const found = new Map<string, Question>();
    for (let tries = 0; tries < 200 && found.size < each; tries += 1) {
      const { prompt, correct, wrong, why } = template.make(draw);
      const [a, b, c] = wrong;
      if (a === undefined || b === undefined || c === undefined || found.has(prompt)) continue;
      found.set(prompt, {
        id: `${prefix}-${idFor(template.topic + prompt)}`,
        topic: template.topic,
        kind: `${prefix}-${template.kind}`,
        prompt,
        options: [correct, a, b, c],
        why,
      });
    }
    return [...found.values()];
  });
}
