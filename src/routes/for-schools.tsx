import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Field } from "@/components/account/fields";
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

const fields = [
  { name: "School", autoComplete: "organization" },
  { name: "Town and state", autoComplete: "off" },
  { name: "Your name", autoComplete: "name" },
  { name: "Your role at the school", autoComplete: "organization-title" },
  { name: "Phone number", type: "tel", autoComplete: "tel" },
  { name: "Number of students", type: "number", min: 1 },
  { name: "Number of teachers", type: "number", min: 1 },
] as const;

function ForSchools() {
  const [opened, setOpened] = useState(false);

  /** We have no school records yet, so this starts an email rather than pretending to save. */
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const lines = fields.map(({ name }) => `${name}: ${String(data.get(name)).trim()}`);
    const subject = `School account: ${String(data.get("School")).trim()}`;
    const body = ["We would like a school account.", "", ...lines].join("\r\n");
    window.location.href = `mailto:${site.contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setOpened(true);
  };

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
          <h2 className="text-2xl font-bold">Ask for a school account</h2>
          <p className="mt-3 max-w-xl text-lg">
            Fill this in and we will start an email to us with your answers. Nothing is sent until
            you press send in your email app.
          </p>
          <form className="mt-6 grid max-w-xl gap-6" onSubmit={submit}>
            {fields.map(({ name, ...input }) => (
              <Field key={name} label={name} name={name} required maxLength={120} {...input} />
            ))}
            <button type="submit" className={buttonClass("cta")}>
              Start the email
            </button>
            <p role="status" className="text-lg empty:hidden">
              {opened
                ? `Your email app should now be open. If it is not, write to ${site.contactEmail}.`
                : ""}
            </p>
          </form>
        </section>
        <section>
          <h2 className="text-2xl font-bold">What happens next</h2>
          <ol className="mt-4 grid list-decimal gap-3 pl-6 text-lg">
            <li>We reply to talk about what your school needs.</li>
            <li>We agree a price with you.</li>
            <li>We set up your school account and help you add your teachers and students.</li>
          </ol>
          <p className="mt-6 text-muted-foreground">
            Please do not send students’ names or details in this first email.
          </p>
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
