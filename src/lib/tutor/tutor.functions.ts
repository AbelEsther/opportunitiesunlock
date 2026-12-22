import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { explainPrompt, followUpPrompt, photoPrompt, quizPrompt } from "./prompts";
import {
  answer,
  explainInput,
  explanation,
  followUpInput,
  photo,
  photoInput,
  quiz,
  quizInput,
} from "./schema";

export const explainTopic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(explainInput)
  .handler(async ({ data, context }) => {
    const { tutorRequest, realRefs } = await import("./tutor.server");
    const reply = await tutorRequest(context, explainPrompt(data), explanation);
    return realRefs(reply, data.material?.sections ?? []);
  });

export const askFollowUp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(followUpInput)
  .handler(async ({ data, context }) => {
    const { tutorRequest, realRefs } = await import("./tutor.server");
    const reply = await tutorRequest(context, followUpPrompt(data), answer);
    return realRefs(reply, data.material?.sections ?? []);
  });

export const makeQuiz = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(quizInput)
  .handler(async ({ data, context }) => {
    const { tutorRequest } = await import("./tutor.server");
    return tutorRequest(context, quizPrompt(data), quiz);
  });

/** Reads a photo once. The photo is not kept; only the text goes back to the student. */
export const readPhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(photoInput)
  .handler(async ({ data, context }) => {
    const { tutorRequest } = await import("./tutor.server");
    return tutorRequest(context, photoPrompt, photo, data.image);
  });
