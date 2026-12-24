import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { ExtraTimeChoice } from "@/components/live/ExtraTime";
import { buttonClass } from "@/components/site/buttons";
import { Choice } from "@/components/study/Choice";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { TestPage } from "@/components/study/TestPage";
import { BOOK_QUESTIONS, BOOK_SHORT, BOOK_TEST, readingText } from "@/lib/jamb/reading-text";
import { site } from "@/lib/site";
import { startBookPractice } from "@/lib/study/session";
import { useStudy } from "@/lib/study/store";
import { ENGLISH } from "@/lib/study/subjects";

const title = `${readingText.title} questions | ${site.name}`;
const description = `${BOOK_QUESTIONS} practice questions on ${readingText.title}, the JAMB ${readingText.year} reading text for Use of English.`;

export const Route = createFileRoute("/practice/wounds-to-wings")({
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
  component: BookPractice,
});

function BookPractice() {
  const study = useStudy();
  const [count, setCount] = useState(BOOK_SHORT);
  const [extra, setExtra] = useState(0);
  // About 40 seconds each, as in the exam.
  const minutes = Math.ceil((count * 40) / 60) + extra;
  return (
    <StudyPage
      title={readingText.title}
      intro={`Questions on the JAMB ${readingText.year} reading text. They give the story away, so read the book first.`}
    >
      {study ? (
        <TestPage
          study={study}
          testKey={BOOK_TEST}
          subjects={[ENGLISH]}
          facts={[
            `You have ${minutes} minutes, which is about 40 seconds a question${extra ? `, with your ${extra} extra minutes` : ""}.`,
            "The questions come in a different order each time, and new ones come first.",
            "Each answer tells you which chapter to go back to.",
            "The clock stops if you leave the page, and your answers are saved on this device.",
          ]}
          choice={
            <>
              <fieldset className="mb-6">
                <legend className="font-semibold">How many questions?</legend>
                <div className="mt-3 flex flex-wrap gap-3">
                  {[BOOK_SHORT, BOOK_QUESTIONS].map((number) => (
                    <Choice
                      key={number}
                      type="radio"
                      name="count"
                      checked={count === number}
                      onChange={() => setCount(number)}
                    >
                      {number === BOOK_QUESTIONS ? `All ${number}` : `${number}`}
                    </Choice>
                  ))}
                </div>
              </fieldset>
              <ExtraTimeChoice value={extra} onChange={setExtra} />
            </>
          }
          startLabel="Start"
          create={(bank) => startBookPractice(bank, ENGLISH, count, minutes, study.seen)}
          after={
            <>
              <Link to="/practice" className={buttonClass("cta")}>
                Choose other practice
              </Link>
              <Link to="/reading-text" className={buttonClass("outline")}>
                About the book
              </Link>
            </>
          }
        />
      ) : (
        <Loading />
      )}
    </StudyPage>
  );
}
