import { z } from "zod";

import { watClock, watDate } from "@/lib/live/time";
import type { LiveEvent } from "@/lib/live/use-events";
import { rollOver, type Plan, type Slot } from "@/lib/study/plan";
import { call } from "@/lib/study/sync";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
/** Checked, because a plan is saved by the student’s own device. */
const reply = z.object({
  plan: z
    .object({
      startDate: day,
      weeks: z.number().int().min(1).max(60),
      slots: z.array(
        z.object({
          id: z.string(),
          week: z.number().int(),
          date: day,
          subject: z.string(),
          topic: z.string(),
          done: z.boolean(),
          from: z.number().int().optional(),
        }),
      ),
    })
    .nullable(),
  setup: z
    .object({
      subjects: z.array(z.string()),
      days: z.array(z.number()),
      startTime: z.string().regex(/^\d{1,2}:\d{2}/),
    })
    .nullable(),
  classes: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      starts_at: z.string(),
      teacher: z.string(),
      over: z.boolean(),
      attended: z.boolean(),
    }),
  ),
  quizzes: z.array(z.object({ id: z.string(), title: z.string(), opens_at: z.string() })),
});

/** A linked student’s plan and calendar, for their mentor. Needs docs/database/mentor-sees-plan.sql. */
export async function studentPlan(id: string) {
  const { plan, setup, classes, quizzes } = reply.parse(
    await call<unknown>("mentor_student_plan", { p_student: id }),
  );
  const events: LiveEvent[] = [
    ...classes.map((item) => ({
      id: item.id,
      kind: "class" as const,
      date: watDate(item.starts_at),
      time: watClock(item.starts_at),
      title: item.title,
      detail: item.over
        ? `Live class, ${item.attended ? "attended" : "missed"}`
        : `Live class with ${item.teacher}`,
    })),
    ...quizzes.map((item) => ({
      id: item.id,
      kind: "quiz" as const,
      date: watDate(item.opens_at),
      time: watClock(item.opens_at),
      title: item.title,
      detail: "Live quiz opens",
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  // Unfinished sessions move into this week when the student next opens their plan. Shown that way here
  // too, so that it matches the count beside their name.
  return {
    events,
    plan:
      plan && setup
        ? {
            plan: rollOver(
              { ...plan, slots: plan.slots as Slot[] } satisfies Plan,
              setup,
              new Date(),
            ),
            setup,
          }
        : null,
  };
}
