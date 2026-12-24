import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { styles } from "./rules";

// Each one is written out in full: the build only moves `createServerFn({…})` to the server when it can see it.
const subject = z.string().min(2).max(60);
const id = z.string().uuid();

export const beginBest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ subject }))
  .handler(async ({ data, context }) =>
    (await import("./play.server")).startBest(context.userId, data.subject),
  );
export const beginDuel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ subject, ranked: z.boolean(), friend: z.boolean() }))
  .handler(async ({ data, context }) =>
    (await import("./play.server")).startDuel(context.userId, data),
  );
export const openDuel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ id }))
  .handler(async ({ data, context }) =>
    (await import("./play.server")).playDuel(context.userId, data.id),
  );
export const openCompetition = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ id, count: z.number().int().min(5).max(20) }))
  .handler(async ({ data, context }) =>
    (await import("./play.server")).playCompetition(context.userId, data.id, data.count),
  );
export const beginCampus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    z.object({ subject, place: z.string().max(20), topic: z.string().min(2).max(120).nullable() }),
  )
  .handler(async ({ data, context }) =>
    (await import("./play.server")).startCampus(context.userId, data),
  );
export const beginQuest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ subject }))
  .handler(async ({ data, context }) =>
    (await import("./play.server")).startQuest(context.userId, data.subject),
  );
export const finish = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ id, answers: z.array(z.number().int().min(0).max(3).nullable()).max(20) }))
  .handler(async ({ data, context }) =>
    (await import("./play.server")).finishRound(context.userId, data.id, data.answers),
  );
export const review = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ id }))
  .handler(async ({ data, context }) =>
    (await import("./play.server")).lookBack(context.userId, data.id),
  );
export const createCompetition = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    z.object({
      title: z.string().trim().min(3).max(80),
      style: z.enum(styles).default("quiz"),
      subject,
      topics: z.array(z.string().max(120)).max(20),
      count: z.number().int().min(5).max(20),
      minutes: z.number().int().min(2).max(60),
      opens_at: z.string().datetime(),
      closes_at: z.string().datetime(),
      audience: z.enum(["all", "subject", "mentees", "chosen"]),
      students: z.array(z.string().uuid()).max(5000),
    }),
  )
  .handler(async ({ data, context }) =>
    (await import("./play.server")).newCompetition(context.supabase, data),
  );
