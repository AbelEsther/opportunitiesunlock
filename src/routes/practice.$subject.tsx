import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useState } from "react";

import { ExtraTimeChoice } from "@/components/live/ExtraTime";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { TestPage } from "@/components/study/TestPage";
import { readingText } from "@/lib/jamb/reading-text";
import { startTest } from "@/lib/study/session";
import { useStudy } from "@/lib/study/store";
import { ENGLISH, findBySlug } from "@/lib/study/subjects";
import { site } from "@/lib/site";

export const Route = createFileRoute("/practice/$subject")({
  loader: ({ params }) => {
    const subject = findBySlug(params.subject);
    if (!subject) throw notFound();
    return { name: subject.name };
  },
  head: ({ loaderData }) => {
    const name = loaderData?.name ?? "Subject";
    const title = `${name} practice | ${site.name}`;
    const description = `Timed ${name} practice with as many questions as the real JAMB paper.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: PracticeSubject,
});

function PracticeSubject() {
  const study = useStudy();
  const [extra, setExtra] = useState(0);
  const subject = findBySlug(Route.useParams().subject);
  if (!subject) return null;
  const minutes = subject.minutes + extra;
  return (
    <StudyPage title={`${subject.name} practice`}>
      {study ? (
        <TestPage
          key={subject.slug}
          study={study}
          testKey={`practice:${subject.slug}`}
          subjects={[subject.name]}
          facts={[
            `There are ${subject.questions} questions, the same number as in JAMB, from all topics.`,
            extra
              ? `You have ${minutes} minutes, with your ${extra} extra minutes. The real exam does not have these.`
              : `You have ${minutes} minutes, which is about 40 seconds a question, as in the real exam.`,
            "The clock stops if you leave the page, and your answers are saved on this device.",
            "The questions change each time, and new ones come first.",
          ]}
          choice={<ExtraTimeChoice value={extra} onChange={setExtra} />}
          startLabel="Start practising"
          create={(bank) =>
            startTest(
              "practice",
              bank,
              [{ subject: subject.name, count: subject.questions }],
              minutes,
              study.seen,
            )
          }
          after={
            <>
              <Link to="/practice" className={buttonClass("cta")}>
                Choose another subject
              </Link>
              {subject.name === ENGLISH ? (
                <Link to="/reading-text" className={buttonClass("outline")}>
                  See the {readingText.year} reading text
                </Link>
              ) : null}
            </>
          }
        />
      ) : (
        <Loading />
      )}
    </StudyPage>
  );
}
