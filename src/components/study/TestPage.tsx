import type { ReactNode } from "react";

import { buttonClass } from "@/components/site/buttons";
import type { Session } from "@/lib/study/session";
import { setSession, type StudyState } from "@/lib/study/store";
import type { Bank } from "@/lib/study/subjects";

import { Loading } from "./StudyPage";
import { TestReview } from "./TestReview";
import { TestRunner } from "./TestRunner";
import { useBank } from "./use-bank";

/** One test from start to finish: what to expect, the questions, then the marked answers. */
export function TestPage({
  study,
  testKey,
  subjects,
  facts,
  startLabel,
  create,
  after,
  choice,
}: {
  study: StudyState;
  testKey: string;
  subjects: readonly string[];
  facts: readonly string[];
  startLabel: string;
  create: (bank: Bank) => Session;
  after: ReactNode;
  /** Something to choose before starting, such as extra time. */
  choice?: ReactNode;
}) {
  const session = study.sessions[testKey];
  // A saved test keeps its own subjects, even if the student has since changed theirs.
  const names = session ? [...new Set(session.items.map((item) => item.subject))] : subjects;
  const { bank, failed, retry } = useBank(names);

  if (failed) {
    return (
      <div role="alert">
        <p className="text-lg">
          The questions did not load. Check your connection, then try again. Your answers are safe.
        </p>
        <button type="button" className={buttonClass("cta", "mt-6")} onClick={retry}>
          Try again
        </button>
      </div>
    );
  }
  if (!bank) return <Loading>Loading questions</Loading>;

  const start = () => {
    setSession(testKey, create(bank));
    window.scrollTo(0, 0);
  };

  if (!session) {
    return (
      <div className="max-w-2xl">
        <h2 className="text-2xl font-bold">Before you start</h2>
        <ul className="mt-5 grid gap-3 text-lg">
          {facts.map((fact) => (
            <li key={fact} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
              <span className="arch mt-1.5 h-5 w-3.5 bg-primary" aria-hidden="true" />
              {fact}
            </li>
          ))}
        </ul>
        {choice ? <div className="mt-6 max-w-xs">{choice}</div> : null}
        <button
          type="button"
          className={buttonClass("cta", "mt-8 min-h-14 px-7 text-lg")}
          onClick={start}
        >
          {startLabel}
        </button>
      </div>
    );
  }
  return session.finished ? (
    <TestReview session={session} bank={bank} onAgain={start} after={after} />
  ) : (
    <TestRunner testKey={testKey} session={session} bank={bank} />
  );
}
