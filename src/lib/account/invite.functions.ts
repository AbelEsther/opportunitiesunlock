import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Written out in full, because the build moves only this exact form to the server.
export const sendInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    z.object({
      to: z.discriminatedUnion("kind", [
        z.object({ kind: z.literal("school"), school: z.string().uuid() }),
        z.object({ kind: z.literal("admin"), email: z.string().email().max(255) }),
      ]),
      /** Where the link comes back to. The login service refuses any address that is not this site. */
      origin: z.string().url().max(200),
    }),
  )
  .handler(async ({ data, context }) =>
    (await import("./invite.server")).emailInvitation(
      context,
      data.to,
      new URL(data.origin).origin,
    ),
  );
