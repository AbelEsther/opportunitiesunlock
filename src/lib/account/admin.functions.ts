import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Deletes a student, mentor or school account for good. Only administrators can. */
export const deleteAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const { removeAccount } = await import("./admin.server");
    return removeAccount(context, data.id);
  });

/** How often each person has used the tutor. Never what they asked, which is not kept. */
export const listTutorUse = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { tutorUse } = await import("./admin.server");
    return tutorUse(context);
  });

/** A mentor sees the same about their own students. */
export const listMenteeTutorUse = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { menteeTutorUse } = await import("./admin.server");
    return menteeTutorUse(context);
  });
