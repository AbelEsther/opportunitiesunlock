import { createFileRoute } from "@tanstack/react-router";

import { CourseChecker } from "@/components/exam/CourseChecker";
import { KeyDates } from "@/components/exam/KeyDates";
import { JumpTo, Part } from "@/components/exam/parts";
import { TextPage } from "@/components/site/TextPage";
import { site } from "@/lib/site";

const title = `Key dates and course checker | ${site.name}`;
const description =
  "JAMB 2027 dates with countdowns, and a check that your JAMB subjects fit the course and university you want.";

export const Route = createFileRoute("/key-dates")({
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
  component: DatesAndCourses,
});

const parts = [
  ["dates", "Key dates"],
  ["checker", "Course and subject checker"],
] as const;

function DatesAndCourses() {
  return (
    <TextPage title={site.datesLabel} wide>
      <div className="text-lg">
        <p className="max-w-2xl text-xl md:text-2xl">
          Know what is coming, and check that your subjects fit the course you want.
        </p>
        <JumpTo parts={parts} />
        <div className="mt-14 grid gap-20 md:gap-24">
          <Part id="dates" title="Key dates for JAMB 2027">
            <KeyDates />
          </Part>
          <Part id="checker" title="Course and subject checker">
            <div className="mt-6">
              <CourseChecker />
            </div>
          </Part>
        </div>
      </div>
    </TextPage>
  );
}
