import { Link } from "@tanstack/react-router";

import { FormError } from "@/components/account/fields";
import { ContactMessages } from "@/components/admin/ContactMessages";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { call, isMissing, useAction, useLive } from "@/lib/live/api";
import { wat } from "@/lib/live/time";
import type { Report } from "@/lib/live/types";

/** Concerns and wrong questions sent by students and mentors. */
/** Messages from the contact page, then reports from live classes and quizzes. */
export function Reports({ who }: { who: string }) {
  return (
    <div className="grid gap-16">
      <ContactMessages />
      <LiveReports who={who} />
    </div>
  );
}

function LiveReports({ who }: { who: string }) {
  const query = useLive<Report[]>("list_reports", {}, { who, often: true });
  const { run, busy, error } = useAction();
  if (isMissing(query.error)) {
    return <p className="text-lg">Live quizzes and classes have not been switched on yet.</p>;
  }
  if (query.isError) return <p className="text-lg">We could not load the reports. Try again.</p>;
  if (!query.data) return <Loading />;
  return (
    <section>
      <h2 className="text-3xl font-bold">Live classes and quizzes ({query.data.length})</h2>
      <p className="mt-2 max-w-2xl text-lg">
        Read concerns as soon as you can. They appear only here: we do not email you about them.
      </p>
      <FormError>{error}</FormError>
      {query.data.length ? (
        <ul className="mt-6 max-w-3xl divide-y border-y">
          {query.data.map((report) => (
            <li key={report.id} className="grid gap-2 py-5">
              <p className="font-bold">
                {report.kind === "concern" ? "Concern" : "Question reported as wrong"}
                {report.about ? `: ${report.about}` : ""}
              </p>
              <p className="whitespace-pre-line break-words text-lg">{report.body}</p>
              <p className="text-muted-foreground">
                From {report.from}, {wat(report.created_at)}
              </p>
              <div className="flex flex-wrap gap-3">
                {report.class_id ? (
                  <Link
                    to="/live-classes/$id"
                    params={{ id: report.class_id }}
                    className={buttonClass("outline", "min-h-11")}
                  >
                    Open the class
                  </Link>
                ) : null}
                {report.quiz_id ? (
                  <Link
                    to="/live-quizzes/$id"
                    params={{ id: report.quiz_id }}
                    className={buttonClass("outline", "min-h-11")}
                  >
                    Open the quiz
                  </Link>
                ) : null}
                <button
                  type="button"
                  className={buttonClass("cta", "min-h-11")}
                  disabled={busy}
                  onClick={() => void run(() => call("resolve_report", { p_id: report.id }))}
                >
                  Mark as dealt with
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-6 text-lg">Nothing is waiting.</p>
      )}
    </section>
  );
}
