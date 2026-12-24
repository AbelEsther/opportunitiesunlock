import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { Check, ChevronDown } from "lucide-react";

import { ScoreBar } from "@/components/study/StudyPage";
import { WeekList } from "@/components/study/WeekList";
import { supabase } from "@/integrations/supabase/client";
import { useSessionUser } from "@/lib/account/session";
import { allResults, type PastPlan } from "@/lib/study/archive";
import { weekSlots } from "@/lib/study/plan";
import { pastReports } from "@/lib/study/progress";
import { percent } from "@/lib/study/session";
import type { StudyState } from "@/lib/study/store";

const day = (date: string) => format(parseISO(date), "d MMMM yyyy");

/**
 * Weekly quizzes that are in the account but in no plan on this device. Before earlier plans were
 * kept, a new plan took its quizzes out of the student’s own copy, but not out of their account.
 */
function useOtherQuizzes(study: StudyState) {
  const id = useSessionUser()?.id;
  const query = useQuery({
    queryKey: ["account", "my-weekly-quizzes", id],
    enabled: id !== undefined,
    retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("study_results")
        .select("id, week, right, total, taken_at")
        .eq("student_id", id!)
        .eq("kind", "quiz")
        .order("taken_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data;
    },
  });
  const here = new Set(allResults(study).map((result) => result.id));
  return query.data?.filter((row) => !here.has(row.id)) ?? [];
}

/** Study plans the student has replaced. They can look back at them, but not change them. */
export function PastPlans({ study }: { study: StudyState }) {
  const others = useOtherQuizzes(study);
  if (!study.past.length && !others.length) return null;
  return (
    <section aria-labelledby="past">
      <h2 id="past" className="text-3xl font-bold">
        Earlier study plans
      </h2>
      <p className="mt-3 max-w-2xl text-lg">
        When you make a new plan, the old one is kept here with its quiz scores.
      </p>
      <ul className="mt-6 grid gap-4">
        {[...study.past].reverse().map((item) => (
          <Past key={item.id} study={study} item={item} />
        ))}
      </ul>
      {others.length ? (
        <div className="mt-10">
          <h3 className="text-2xl font-bold">Other weekly quizzes</h3>
          <p className="mt-2 max-w-2xl">
            You took these before we began to keep earlier plans, so we have only the scores.
          </p>
          <ul className="mt-6 grid gap-5 md:max-w-2xl">
            {others.map((row) => (
              <li key={row.id}>
                <ScoreBar
                  label={`Week ${row.week} quiz, ${format(parseISO(row.taken_at), "d MMM yyyy")}`}
                  value={percent(row.right, row.total)}
                  detail={`${row.right} of ${row.total}`}
                />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function Past({ study, item }: { study: StudyState; item: PastPlan }) {
  const { plan, quizzes, endedAt } = item;
  const done = plan.slots.filter((slot) => slot.done).length;
  const subjects = [...new Set(plan.slots.map(({ subject }) => subject))];
  return (
    <li>
      <details className="group/plan rounded-2xl border">
        <summary className="flex cursor-pointer list-none items-center gap-4 rounded-2xl p-5 hover:bg-tint [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">
            <strong className="block text-xl">
              {day(plan.startDate)} to {day(endedAt)}
            </strong>
            <span className="mt-1 block break-words">{subjects.join(", ")}</span>
            <span className="mt-1 block text-muted-foreground">
              {done} of {plan.slots.length} sessions done, {quizzes.length}{" "}
              {quizzes.length === 1 ? "weekly quiz" : "weekly quizzes"} taken
            </span>
          </span>
          <ChevronDown
            className="size-6 shrink-0 transition-transform group-open/plan:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <div className="border-t p-5">
          <WeekList
            ended
            weeks={pastReports(study, item)}
            more={(week) => <Sessions slots={weekSlots(plan, week)} />}
          />
        </div>
      </details>
    </li>
  );
}

function Sessions({ slots }: { slots: PastPlan["plan"]["slots"] }) {
  if (!slots.length) return null;
  return (
    <details className="mt-4">
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-primary underline underline-offset-4">
        See the sessions
      </summary>
      <ul className="mt-2 grid gap-2">
        {slots.map((slot) => (
          <li key={slot.id} className="flex items-start gap-2">
            {slot.done ? (
              <Check className="mt-0.5 size-5 shrink-0 text-primary" aria-label="Done" />
            ) : (
              <span
                className="mt-1 size-4 shrink-0 rounded-full border-2"
                role="img"
                aria-label="Not done"
              />
            )}
            <span className="min-w-0 break-words">
              {slot.subject}: {slot.topic}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
