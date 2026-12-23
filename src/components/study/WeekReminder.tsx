import { Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";

import { weekEnding } from "@/lib/study/plan";
import { useStudy } from "@/lib/study/store";

const WHEN = ["today", "tomorrow"];
export const endsWhen = (daysLeft: number) => WHEN[daysLeft] ?? `in ${daysLeft} days`;

/** In the last days of a study week, tells the student what is left and what happens to it. */
export function WeekReminder() {
  const plan = useStudy()?.plan;
  const ending = plan ? weekEnding(plan, new Date()) : null;
  if (!plan || !ending) return null;
  const { week, left, daysLeft } = ending;
  return (
    <section
      aria-label="Study plan reminder"
      className="mb-10 flex gap-3 rounded-2xl border-2 border-foreground px-5 py-4 print:hidden"
    >
      <Bell className="mt-1 size-5 shrink-0" aria-hidden="true" />
      <div>
        <p className="text-lg font-semibold">
          Week {week} of your study plan ends {endsWhen(daysLeft)}. You have {left}{" "}
          {left === 1 ? "session" : "sessions"} left.
        </p>
        <p className="mt-1">
          {week < plan.weeks
            ? `Anything you do not finish moves to week ${week + 1}. `
            : "This is the last week of your plan. "}
          <Link
            to="/study-plan"
            className="font-semibold text-primary underline underline-offset-4"
          >
            Open my study plan
          </Link>
        </p>
      </div>
    </section>
  );
}
