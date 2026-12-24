import { Link } from "@tanstack/react-router";
import { GraduationCap, HeartHandshake, School, type LucideIcon } from "lucide-react";

import { buttonClass } from "@/components/site/buttons";
import { site } from "@/lib/site";

type Kind = "student" | "mentor" | "school";

const types: {
  kind: Kind;
  title: string;
  price: string;
  icon: LucideIcon;
  gives: readonly string[];
  needs: string;
  create: string;
}[] = [
  {
    kind: "student",
    title: "Student",
    price: "Free",
    icon: GraduationCap,
    gives: [
      `The ${site.tutorLabel}, which explains topics and answers your questions`,
      "A mentor, once we have linked you with one",
      "Your subjects and exam year in one place",
    ],
    needs:
      "Your name, state, four JAMB subjects and exam year. If you are under 18, we also need your parent or guardian’s consent before you use the tutor, have a mentor or message other people.",
    create: "Create a student account",
  },
  {
    kind: "mentor",
    title: "Mentor",
    price: "Free",
    icon: HeartHandshake,
    gives: [
      "A list of the students linked with you",
      "Their subjects and exam year, so you know how to help",
      "The result of your application",
    ],
    needs:
      "You must be 18 or over. Tell us your subjects, your experience and why you want to help. We review every application before you can see any student.",
    create: "Create a mentor account",
  },
  {
    kind: "school",
    title: "School",
    price: "Paid",
    icon: School,
    gives: [
      "Your students managed in one place",
      "Mentor access for your teachers",
      "Your students assigned to your own teachers",
    ],
    needs:
      "Tell us about your school and who we should contact. We agree a price with you, then switch the account on.",
    create: "Create a school account",
  },
];

const createTo = {
  student: { to: "/join" },
  mentor: { to: "/join", search: { as: "mentor" } },
  school: { to: "/join", search: { as: "school" } },
} as const;

/** What visitors see on the account page before they log in. */
export function AccountTypes() {
  return (
    <>
      <ul className="grid gap-6 lg:grid-cols-3">
        {types.map((type) => (
          <li key={type.kind} className="flex flex-col rounded-2xl border-2 bg-card p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-3 text-2xl font-bold">
                <type.icon className="size-7 text-primary" aria-hidden="true" />
                {type.title}
              </h2>
              <span className="rounded-full bg-secondary px-3 py-1 font-semibold">
                {type.price}
              </span>
            </div>
            <h3 className="mt-5 font-semibold">What you get</h3>
            <ul className="mt-2 grid list-disc gap-2 pl-5">
              {type.gives.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <h3 className="mt-5 font-semibold">What we ask for</h3>
            <p className="mb-6 mt-2 text-muted-foreground">{type.needs}</p>
            <div className="mt-auto grid gap-3">
              <Link {...createTo[type.kind]} className={buttonClass("cta")}>
                {type.create}
              </Link>
              <Link
                to="/login"
                search={type.kind === "student" ? {} : { as: type.kind }}
                className={buttonClass("outline")}
              >
                {type.title} log in
              </Link>
            </div>
          </li>
        ))}
      </ul>

      <section className="mt-14 max-w-2xl text-lg [&_a]:font-semibold [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4">
        <h2 className="text-2xl font-bold">Good to know</h2>
        <ul className="mt-4 grid list-disc gap-3 pl-6">
          <li>
            You do not need an account for <Link to="/practice">practice</Link>, the{" "}
            <Link to="/readiness-test">readiness test</Link>, the{" "}
            <Link to="/mock-exam">mock exam</Link> or a <Link to="/study-plan">study plan</Link>.
          </li>
          <li>
            Without an account, your answers and scores stay on the phone or computer you use. Log
            in as a student to save them to your account.
          </li>
          <li>
            Each email address can have one type of account. To have another type, use a different
            email. Only an administrator, or an admin of a school, can be a mentor with the same
            one.
          </li>
          <li>Never use your JAMB password here. We will not ask for it, or for your PIN.</li>
          <li>
            Read how we use your information in <Link to="/privacy">Privacy</Link>, and the rules in{" "}
            <Link to="/terms">Terms</Link>.
          </li>
        </ul>
      </section>
    </>
  );
}
