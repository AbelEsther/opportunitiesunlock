import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";

import { PaneBody, PaneHead } from "@/components/site/Mailbox";
import { EventRows } from "@/components/live/EventRows";
import { PlanView } from "@/components/study/PlanView";
import { Loading } from "@/components/study/StudyPage";
import type { Tables } from "@/integrations/supabase/types";
import { isMissing } from "@/lib/live/api";
import { studentPlan } from "@/lib/account/student-plan";
import { toDay } from "@/lib/study/plan";

/** One student’s plan and calendar, as they see it, with nothing that a mentor could change. */
export function PlanPane({
  student,
  name,
  onBack,
}: {
  student: Tables<"students">;
  name: string;
  onBack: () => void;
}) {
  const query = useQuery({
    queryKey: ["account", "student-plan", student.user_id],
    retry: false,
    refetchOnWindowFocus: true,
    queryFn: () => studentPlan(student.user_id),
  });
  const soon = query.data?.events.filter(({ date }) => date >= toDay(new Date())) ?? [];
  return (
    <>
      <PaneHead
        name={name}
        about={`${student.subjects.join(", ")}. Exam year ${student.exam_year}`}
        onBack={onBack}
      />
      <PaneBody label="Study plan">
        <div className="rounded-2xl border bg-background p-4 @3xl:p-6">
          {query.isError ? (
            <p>
              {isMissing(query.error)
                ? "Study plans are not switched on for mentors yet."
                : "We could not load this plan. Refresh the page to try again."}
            </p>
          ) : !query.data ? (
            <Loading>Loading the plan</Loading>
          ) : query.data.plan ? (
            <PlanView {...query.data.plan} events={query.data.events} />
          ) : (
            <>
              <p className="text-lg">
                {student.preferred_name} has no study plan yet. It appears here after they take the
                readiness test.
              </p>
              {soon.length ? (
                <div className="mt-6">
                  <h3 className="mb-3 text-xl font-bold">
                    Live classes and quizzes from {format(parseISO(toDay(new Date())), "d MMMM")}
                  </h3>
                  <EventRows events={soon.slice(0, 10)} links={false} />
                </div>
              ) : null}
            </>
          )}
        </div>
      </PaneBody>
    </>
  );
}
