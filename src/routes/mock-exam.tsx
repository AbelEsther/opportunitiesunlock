import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { buttonClass } from "@/components/site/buttons";
import { Choice } from "@/components/study/Choice";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { TestPage } from "@/components/study/TestPage";
import { useDisplay, withExtraTime } from "@/lib/app/display";
import { MOCK_MINUTES, startTest } from "@/lib/study/session";
import { removeSession, useStudy, type StudyState } from "@/lib/study/store";
import { ENGLISH, findSubject, subjects } from "@/lib/study/subjects";

const title = "Mock exam | Opportunities Unlock JAMB Mentorship";
const description =
  "A full JAMB-style mock exam: 180 questions in four subjects, with 2 hours on the clock.";

export const Route = createFileRoute("/mock-exam")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MockExam,
});

function MockExam() {
  const study = useStudy();
  return (
    <StudyPage
      title="Full mock exam"
      intro="Practise the whole exam in one sitting. We wrote these questions ourselves in the JAMB style. They are not official JAMB questions."
    >
      {study ? <Mock study={study} /> : <Loading />}
    </StudyPage>
  );
}

const spoken = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `${hours} ${hours === 1 ? "hour" : "hours"}${rest ? ` ${rest} minutes` : ""}`;
};

function Mock({ study }: { study: StudyState }) {
  const display = useDisplay();
  const minutes = withExtraTime(MOCK_MINUTES, display);
  const [chosen, setChosen] = useState(
    () => study.setup?.subjects.filter((name) => name !== ENGLISH && findSubject(name)) ?? [],
  );
  const session = study.sessions["mock"];
  const ready = chosen.length === 3;

  return (
    <>
      {session ? null : (
        <fieldset className="mb-12 max-w-3xl">
          <legend className="font-display text-2xl font-bold">Your four subjects</legend>
          <p className="mt-2 text-muted-foreground">
            Everyone takes Use of English. Choose the other three ({chosen.length} of 3 chosen).
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Choice type="checkbox" name="subject" checked disabled onChange={() => {}}>
              {ENGLISH}
            </Choice>
            {subjects
              .filter(({ name }) => name !== ENGLISH)
              .map(({ name }) => (
                <Choice
                  key={name}
                  type="checkbox"
                  name="subject"
                  checked={chosen.includes(name)}
                  disabled={ready && !chosen.includes(name)}
                  onChange={() =>
                    setChosen(
                      chosen.includes(name)
                        ? chosen.filter((other) => other !== name)
                        : [...chosen, name],
                    )
                  }
                >
                  {name}
                </Choice>
              ))}
          </div>
        </fieldset>
      )}
      {session || ready ? (
        <TestPage
          study={study}
          testKey="mock"
          subjects={[ENGLISH, ...chosen]}
          facts={[
            "There are 180 questions: 60 in Use of English and 40 in each of your other subjects.",
            display.extraTime
              ? `You have ${spoken(minutes)}, with your ${display.extraTime}% extra time.`
              : `You have ${spoken(minutes)} for everything. You decide how long to spend on each subject.`,
            "You can move between subjects at any time, and flag a question to check again later.",
            "Your answers are marked when the time ends, even if you have not finished.",
            "In the real exam the clock never stops. Here it stops if you leave the page, in case your power or network fails.",
          ]}
          startLabel="Start the mock exam"
          create={(bank) =>
            startTest(
              "mock",
              bank,
              Object.keys(bank).map((subject) => ({
                subject,
                count: findSubject(subject)?.questions ?? 0,
              })),
              minutes,
              study.seen,
            )
          }
          after={
            <>
              <button
                type="button"
                className={buttonClass("cta")}
                onClick={() => {
                  removeSession("mock");
                  window.scrollTo(0, 0);
                }}
              >
                Set up another mock exam
              </button>
              <Link to="/practice" className={buttonClass("outline")}>
                Practise one subject
              </Link>
            </>
          }
        />
      ) : (
        <p className="text-lg">Choose three subjects to continue.</p>
      )}
    </>
  );
}
