import { createFileRoute, Link } from "@tanstack/react-router";

import { buttonClass } from "@/components/site/buttons";
import { StudyPage } from "@/components/study/StudyPage";
import { site } from "@/lib/site";

const title = `For schools | ${site.name}`;
const description = "Use UnlockJAMB with your students, with your own teachers as their mentors.";

export const Route = createFileRoute("/for-schools")({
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
  component: ForSchools,
});

const offers = [
  ["Manage your students", "Keep all of your JAMB students in one place."],
  [
    "Bring your teachers",
    "Your teachers get mentor access, so students hear from people they know.",
  ],
  ["Match them up", "Assign each student to one of your own teachers."],
] as const;

function ForSchools() {
  return (
    <StudyPage
      title={site.schoolsLabel}
      intro={`Use ${site.name} with your own students and teachers. It is free for students who join by themselves. Schools pay, and we help you manage your students.`}
    >
      <dl className="grid gap-6 md:grid-cols-3">
        {offers.map(([name, text]) => (
          <div key={name} className="border-t-4 border-primary pt-4">
            <dt className="font-display text-xl font-bold">{name}</dt>
            <dd className="mt-2 text-muted-foreground">{text}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-14 grid gap-12 lg:grid-cols-[3fr_2fr]">
        <section>
          <h2 className="text-2xl font-bold">Set up your school</h2>
          <p className="mt-3 max-w-xl text-lg">
            Create an account and tell us about your school. It costs nothing to ask, and you pay
            only after we have agreed a price with you.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/join" search={{ as: "school" }} className={buttonClass("cta")}>
              Create a school account
            </Link>
            <Link to="/login" search={{ as: "school" }} className={buttonClass("outline")}>
              School log in
            </Link>
          </div>
          <p className="mt-6 max-w-xl text-lg">
            Have a question first? Email{" "}
            <a
              href={`mailto:${site.contactEmail}?subject=${encodeURIComponent("School account")}`}
              className="break-words font-semibold text-primary underline underline-offset-4"
            >
              {site.contactEmail}
            </a>
            .
          </p>
        </section>
        <section>
          <h2 className="text-2xl font-bold">What happens next</h2>
          <ol className="mt-4 grid list-decimal gap-3 pl-6 text-lg">
            <li>We contact you to talk about what your school needs.</li>
            <li>We agree a price with you.</li>
            <li>We switch your account on. You get one code for teachers and one for students.</li>
            <li>You approve each teacher, then match students with them.</li>
          </ol>
          <p className="mt-6">
            <Link to="/account" className="font-semibold text-primary underline underline-offset-4">
              See student and mentor accounts
            </Link>
          </p>
        </section>
      </div>
    </StudyPage>
  );
}
