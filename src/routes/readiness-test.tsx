import { createFileRoute, Link } from "@tanstack/react-router";

import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { TestPage } from "@/components/study/TestPage";
import { startTest } from "@/lib/study/session";
import { useDisplay, withExtraTime } from "@/lib/app/display";
import { useStudy } from "@/lib/study/store";
import { site } from "@/lib/site";

const title = `Readiness test | ${site.name}`;
const description =
  "Forty questions in your four JAMB subjects, to show where you stand and build your study plan.";

export const Route = createFileRoute("/readiness-test")({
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
  component: ReadinessTest,
});

const PER_SUBJECT = 10;
const MINUTES = 30;

function ReadinessTest() {
  const study = useStudy();
  const minutes = withExtraTime(MINUTES, useDisplay());
  const setup = study?.setup;
  return (
    <StudyPage
      title="Readiness test"
      intro="See where you stand today. This is a starting estimate, not a JAMB score."
    >
      {!study ? (
        <Loading />
      ) : !setup ? (
        <div>
          <p className="text-lg">First, choose your four subjects.</p>
          <Link to="/get-started" className={buttonClass("cta", "mt-6")}>
            Choose my subjects
          </Link>
        </div>
      ) : (
        <TestPage
          study={study}
          testKey="readiness"
          subjects={setup.subjects}
          facts={[
            `There are ${PER_SUBJECT * setup.subjects.length} questions: ${PER_SUBJECT} each in ${setup.subjects.join(", ")}.`,
            `You have ${minutes} minutes. The clock stops if you leave the page, and your answers are saved, so you can finish later on this device.`,
            "If you do not know an answer, make your best guess. No marks are taken away.",
          ]}
          startLabel="Start the test"
          create={(bank) =>
            startTest(
              "readiness",
              bank,
              setup.subjects.map((subject) => ({ subject, count: PER_SUBJECT })),
              minutes,
              study.seen,
            )
          }
          after={
            <Link to="/study-plan" className={buttonClass("cta")}>
              See my study plan
            </Link>
          }
        />
      )}
    </StudyPage>
  );
}
