import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { FormError } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { call, useAction, useLive } from "@/lib/live/api";
import { quizPhase, useNow, wat } from "@/lib/live/time";
import type { HostQuiz, LiveQuiz, Report } from "@/lib/live/types";
import { percent } from "@/lib/study/session";

import { Confirm } from "./Confirm";
import { AddTime } from "./ExtraTime";
import { QuestionList } from "./QuestionList";
import { Section, TextArea } from "./parts";

export function QuizHost({ quiz, who }: { quiz: LiveQuiz; who: string }) {
  const query = useLive<HostQuiz>("quiz_for_host", { p_id: quiz.id }, { who, often: true });
  const reports = useLive<Report[]>("list_reports", { p_quiz: quiz.id }, { who });
  const { run, busy, error } = useAction();
  const queries = useQueryClient();
  const refresh = () => queries.invalidateQueries({ queryKey: ["live"] });
  const phase = quizPhase(quiz, useNow());
  if (query.isError) return <p className="text-lg">We could not load this quiz. Try again.</p>;
  if (!query.data) return <Loading />;
  const data = query.data;
  const done = data.results.filter(({ finished, started }) => started && finished);
  const missing = data.results.filter(({ started }) => !started);
  const average = done.length
    ? percent(
        done.reduce((sum, { right }) => sum + (right ?? 0), 0),
        done.length * data.questions.length,
      )
    : null;
  const setStatus = (p_status: string) => () =>
    void run(() => call("set_quiz_status", { p_id: quiz.id, p_status }));
  const state = {
    draft: "This is a draft. Students cannot see it.",
    paused: "This quiz is paused. Nobody new can start it.",
    cancelled: "This quiz has been cancelled.",
    published:
      phase === "closed" ? "This quiz has closed. Students can see their results." : "Published.",
  }[data.status];

  return (
    <div className="grid gap-14">
      <div>
        <p className="text-lg font-semibold">{state}</p>
        <p className="mt-1 text-lg">
          Opens {wat(data.opens_at)}. Closes {wat(data.closes_at)} (Nigerian time).{" "}
          {data.questions.length} questions, {data.minutes} minutes. Leaderboard{" "}
          {data.leaderboard ? "on" : "off"}.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          {data.status === "draft" ? (
            <Confirm
              cta
              label="Publish"
              title="Publish this quiz?"
              text="Invited students will see it straight away. Check the questions below first."
              yes="Publish"
              onYes={setStatus("published")}
            />
          ) : null}
          {data.status === "paused" ? (
            <button
              type="button"
              className={buttonClass("cta")}
              disabled={busy}
              onClick={setStatus("published")}
            >
              Open it again
            </button>
          ) : null}
          {data.status !== "cancelled" && phase !== "closed" ? (
            <Link
              to="/live-quizzes/host"
              search={{ id: quiz.id }}
              className={buttonClass("outline")}
            >
              Edit
            </Link>
          ) : null}
          <Link
            to="/live-quizzes/host"
            search={{ copy: quiz.id }}
            className={buttonClass("outline")}
          >
            Duplicate
          </Link>
          <Link
            to="/live-quizzes/host"
            search={{ week: quiz.id }}
            className={buttonClass("outline")}
          >
            Draft next week’s quiz
          </Link>
          {data.status === "published" && phase !== "closed" ? (
            <button
              type="button"
              className={buttonClass("outline")}
              disabled={busy}
              onClick={setStatus("paused")}
            >
              Pause
            </button>
          ) : null}
          {data.status !== "cancelled" && phase !== "closed" ? (
            <Confirm
              label="Cancel the quiz"
              title="Cancel this quiz?"
              text="Students can no longer take it or see results from it. You cannot undo this."
              yes="Cancel the quiz"
              onYes={setStatus("cancelled")}
            />
          ) : null}
        </div>
        <FormError>{error}</FormError>
        {(data.status === "published" || data.status === "paused") && phase !== "closed" ? (
          <div className="mt-6">
            <AddTime
              choices={[5, 10, 15, 30]}
              note="Everyone who has not finished gets it, and the quiz closes that much later."
              onAdd={async (p_minutes) => {
                await call("add_quiz_time", { p_id: quiz.id, p_minutes });
                await refresh();
              }}
            />
          </div>
        ) : null}
      </div>

      {data.status !== "draft" ? (
        <Section id="results" title="Results">
          <p className="text-lg">
            {data.results.length - missing.length} of {data.results.length} invited students{" "}
            {phase === "closed" ? "took part" : "have started"}.
            {average === null ? "" : ` Average score: ${average}%.`}
          </p>
          <ul className="mt-5 max-w-3xl divide-y border-y empty:hidden">
            {data.results
              .filter(({ started }) => started)
              .map((student) => (
                <li key={student.id} className="py-4">
                  <p className="flex justify-between gap-4 text-lg">
                    <strong className="min-w-0 break-words">{student.name}</strong>
                    <span className="shrink-0">
                      {student.finished
                        ? `${percent(student.right ?? 0, data.questions.length)}% (${student.right} of ${data.questions.length})`
                        : "Still working"}
                    </span>
                  </p>
                  {student.finished ? (
                    <Feedback
                      quiz={quiz.id}
                      student={student}
                      label={`Feedback for ${student.name}`}
                    />
                  ) : null}
                </li>
              ))}
          </ul>
          {missing.length ? (
            <p className="mt-5 max-w-3xl">
              <strong>{phase === "closed" ? "Missed it: " : "Not started: "}</strong>
              {missing.map(({ name }) => name).join(", ")}
            </p>
          ) : null}
          <div className="mt-6 max-w-3xl">
            <Feedback
              quiz={quiz.id}
              student={{ id: null, feedback: data.feedback }}
              label="Feedback for everyone"
            />
          </div>
          {data.missed.length ? (
            <div className="mt-8">
              <h3 className="text-2xl font-bold">Most missed questions</h3>
              <ol className="mt-3 max-w-3xl divide-y border-y">
                {data.missed.slice(0, 5).map((row) => (
                  <li key={row.q} className="flex justify-between gap-4 py-3">
                    <span className="min-w-0 break-words">{data.questions[row.q]?.prompt}</span>
                    <strong className="shrink-0">
                      {row.wrong} of {row.of} wrong
                    </strong>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </Section>
      ) : null}

      {reports.data?.length ? (
        <Section id="reports" title="Questions students think are wrong">
          <ul className="max-w-3xl divide-y border-y">
            {reports.data.map((report) => (
              <li key={report.id} className="grid gap-2 py-4">
                <p className="break-words font-semibold">
                  {data.questions[report.question ?? -1]?.prompt}
                </p>
                <p className="break-words">{report.body}</p>
                <button
                  type="button"
                  className={buttonClass("outline", "justify-self-start")}
                  disabled={busy}
                  onClick={() => void run(() => call("resolve_report", { p_id: report.id }))}
                >
                  I have checked this
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3">To correct an answer, choose the right one in the questions below.</p>
        </Section>
      ) : null}

      <Section id="questions" title={`Questions (${data.questions.length})`}>
        <QuestionList
          questions={data.questions}
          fix={
            data.locked
              ? (question, correct) =>
                  void run(() =>
                    call("fix_answer", { p_id: quiz.id, p_question: question, p_correct: correct }),
                  )
              : undefined
          }
        />
      </Section>
    </div>
  );
}

function Feedback({
  quiz,
  student,
  label,
}: {
  quiz: string;
  student: { id: string | null; feedback: string | null };
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const { run, busy, error } = useAction();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const p_text = String(new FormData(event.currentTarget).get("text"));
    const p = { p_id: quiz, p_student: student.id, p_text };
    if (await run(() => call("quiz_feedback", p))) setOpen(false);
  };
  if (!open) {
    return (
      <div className="mt-1">
        {student.feedback ? (
          <p className="whitespace-pre-line break-words text-muted-foreground">
            Your feedback: {student.feedback}
          </p>
        ) : null}
        <button
          type="button"
          className="min-h-11 font-semibold text-primary underline underline-offset-4"
          aria-label={`${student.feedback ? "Change" : "Write"} ${label.toLowerCase()}`}
          onClick={() => setOpen(true)}
        >
          {student.feedback
            ? "Change feedback"
            : student.id
              ? "Write feedback"
              : "Write to everyone"}
        </button>
      </div>
    );
  }
  return (
    <form className="mt-3 grid gap-3" onSubmit={(event) => void submit(event)}>
      <TextArea
        name="text"
        label={label}
        hint="Students see it with their result, after the quiz closes."
        maxLength={1000}
        defaultValue={student.feedback ?? ""}
        autoFocus
      />
      <FormError>{error}</FormError>
      <button type="submit" className={buttonClass("cta", "justify-self-start")} disabled={busy}>
        Save feedback
      </button>
    </form>
  );
}
