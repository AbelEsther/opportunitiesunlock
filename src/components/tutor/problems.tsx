import type { ReactNode } from "react";

import { DAILY_LIMIT, type Problem, type Reply } from "@/lib/tutor/schema";

export type Trouble = Problem | "offline" | "signed_out";

const words: Record<Trouble, string> = {
  busy: "The tutor is busy right now. Wait a minute, then try again.",
  consent:
    "We need your parent or guardian's consent before you can use the tutor. You can still use practice and your study plan.",
  credits:
    "The tutor is resting for now. Try again later. Practice and your study plan still work.",
  failed: "The tutor could not answer that. It has not used up one of your requests. Try again.",
  limit: `You have used all ${DAILY_LIMIT} tutor requests for today. You will get more tomorrow.`,
  no_account: "Finish setting up your student account to use the tutor.",
  not_ready: "The tutor is not switched on yet. Practice and your study plan are ready to use.",
  off_topic: "I can only help with school and exam subjects. Try asking about one of your topics.",
  offline: "You are offline. The tutor needs internet, but your notes and practice still work.",
  review:
    "You can use the tutor once an administrator has approved your account. You can still use practice and your study plan.",
  signed_out: "You have been logged out. Log in again to use the tutor.",
  support: "",
  suspended: "Your account is paused. Contact us if you think this is a mistake.",
};

/** Fixed words, never written by the AI, for a student who may be in distress or danger. */
function Support() {
  return (
    <div className="grid gap-3">
      <p className="text-xl font-bold">It sounds as though things are hard right now.</p>
      <p>
        This tutor is not the right help for that, but a person can be. Please talk to someone you
        trust today, such as a parent, a relative, a teacher or a religious leader. If the first
        person does not help, tell another.
      </p>
      <p>
        If you or someone else is in danger, call{" "}
        <a href="tel:112" className="font-bold underline underline-offset-4">
          112
        </a>{" "}
        or go to the nearest hospital now.
      </p>
    </div>
  );
}

export function TroubleNote({ trouble }: { trouble: Trouble | null }): ReactNode {
  return (
    <div role="alert">
      {trouble ? (
        <div className="max-w-3xl rounded-2xl border-2 border-foreground px-5 py-4 text-lg">
          {trouble === "support" ? <Support /> : <p>{words[trouble]}</p>}
        </div>
      ) : null}
    </div>
  );
}

/** Runs a tutor request and turns anything that goes wrong into a reason we can explain. */
export async function attempt<T>(
  request: () => Promise<Reply<T>>,
): Promise<{ data: T } | { trouble: Trouble }> {
  if (!navigator.onLine) return { trouble: "offline" };
  try {
    const reply = await request();
    return reply.ok ? { data: reply.data } : { trouble: reply.problem };
  } catch (error) {
    const signedOut = error instanceof Error && /unauthorized/i.test(error.message);
    return { trouble: signedOut ? "signed_out" : navigator.onLine ? "failed" : "offline" };
  }
}
