import { z } from "zod";

import { picture } from "./picture";

/** What the browser and the server send each other. Both sides check it. */
export const STYLES = ["Simple", "Step by step", "Exam focused"] as const;
export const EXAMPLES = [
  "No theme",
  "Football",
  "Cooking",
  "Market trading",
  "Music",
  "Farming",
  "Transport",
] as const;

/** Tutor requests each student can make in a day. Each one uses Lovable credits. */
export const DAILY_LIMIT = 20;
export const MAX_MATERIAL = 24_000;

const text = (max: number) => z.string().trim().min(1).max(max);
const section = z.object({ label: text(60), text: z.string().max(MAX_MATERIAL) });

const material = z
  .object({
    sections: z.array(section).min(1).max(80),
    /** True when the file was too long to send all of it. */
    partial: z.boolean(),
  })
  .refine(
    ({ sections }) => sections.reduce((sum, item) => sum + item.text.length, 0) <= MAX_MATERIAL,
    "Too much text",
  );

const lesson = {
  subject: text(60),
  topic: text(200),
  style: z.enum(STYLES),
  example: z.enum(EXAMPLES),
  material: material.nullable(),
};

export const explainInput = z.object(lesson);
export const followUpInput = z.object({
  ...lesson,
  summary: text(3000),
  turns: z.array(z.object({ question: text(1000), answer: text(6000) })).max(6),
  question: text(1000),
});
export const quizInput = z.object({ ...lesson, summary: text(3000) });
export const photoInput = z.object({
  image: z
    .string()
    .max(3_500_000)
    .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/),
});

export type LessonInput = z.infer<typeof explainInput>;
export type FollowUpInput = z.infer<typeof followUpInput>;
export type Section = z.infer<typeof section>;

/** Where an answer came from, when the student has added their own material. */
const from = z.enum(["material", "not_in_material", "general"]).catch("general");
const refs = z.array(z.string()).max(12).catch([]);
const list = (max: number) => z.array(text(1500)).min(1).max(max);

export const explanation = z.object({
  summary: text(2500),
  explanation: list(12),
  example: z.object({ title: text(300), steps: list(12) }),
  keyPoints: list(10),
  mistakes: list(8),
  picture,
  from,
  refs,
});
export const answer = z.object({ answer: list(12), picture, from, refs });
export const quiz = z.object({
  questions: z
    .array(
      z.object({
        question: text(1000),
        correct: text(400),
        wrong: z.array(text(400)).length(3),
        why: text(1000),
      }),
    )
    .length(5),
});
export const photo = z.object({ readable: z.boolean(), text: z.string().max(12_000) });

export type Explanation = z.infer<typeof explanation>;
export type Answer = z.infer<typeof answer>;
export type Quiz = z.infer<typeof quiz>;

export type Problem =
  | "consent"
  | "credits"
  | "failed"
  | "limit"
  | "no_account"
  | "not_ready"
  | "off_topic"
  | "review"
  | "support"
  | "suspended"
  | "busy";

export type Reply<T> = { ok: true; data: T; left: number } | { ok: false; problem: Problem };
