import { createFileRoute, Link } from "@tanstack/react-router";

import {
  ArrowRight,
  CalendarClock,
  ClipboardCheck,
  FileCheck2,
  FileUp,
  GraduationCap,
  type LucideIcon,
  MessageSquareText,
  Printer,
  RefreshCw,
  Route as Way,
  School,
  Scale,
  ShieldAlert,
} from "lucide-react";
import type { ReactNode } from "react";

import { Badge, JumpTo, linkClass, Part, Todo } from "@/components/exam/parts";
import { Campus, OfferLetter, Signpost, TextMessage } from "@/components/exam/Scenes";
import { buttonClass } from "@/components/site/buttons";
import { OfficialLink } from "@/components/site/OfficialLink";
import { TextPage } from "@/components/site/TextPage";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

const title = `After JAMB | ${site.name}`;
const description =
  "How to check your result, prepare for screening, change your course and follow your admission.";

export const Route = createFileRoute("/after-jamb")({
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
  component: AfterJamb,
});

const jamb = "https://www.jamb.gov.ng";
const efacility = "https://efacility.jamb.gov.ng";
/** JAMB’s own website for almost everything on this page. */
const Efacility = () => (
  <span className="[&_a]:font-semibold [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4">
    <OfficialLink href={efacility}>JAMB e-Facility</OfficialLink>
  </span>
);

const parts = [
  ["result", "Checking your result"],
  ["screening", "Post-UTME and screening"],
  ["change", "Changing your course"],
  ["admission", "Following your admission"],
  ["lower", "A lower score"],
] as const;

const screening: readonly (readonly [LucideIcon, string, string])[] = [
  [
    School,
    "Each university is different",
    "Many hold their own test or screening after JAMB. Each one sets its own dates, fee and minimum score.",
  ],
  [
    CalendarClock,
    "Register early",
    "Look on the university’s official website, not on social media.",
  ],
  [
    FileUp,
    "Upload your O’level results",
    "Send them to JAMB if they were not there when you registered.",
  ],
  [
    Scale,
    "Know the minimum score",
    "JAMB also agrees national minimum scores each year. Its 2027 policy meeting is planned for June or July. Reaching the minimum does not guarantee a place.",
  ],
];

const changing: readonly (readonly [string, ReactNode])[] = [
  [
    "Check first",
    <>
      Before you pay, check that your four subjects, your O’level results and your score fit the new
      course. Our{" "}
      <Link to="/course-checker" className={linkClass}>
        course checker
      </Link>{" "}
      shows where to look.
    </>,
  ],
  [
    "Ask for the change",
    <>
      Use <Efacility /> while JAMB has it open. There is a fee.
    </>,
  ],
  [
    "Do it in time",
    "Change before you accept an offer. After that, you may not be able to change.",
  ],
];

const routes: readonly (readonly [LucideIcon, string, ReactNode])[] = [
  [School, "Another university", "Look for the same course at one with a lower requirement."],
  [Way, "A related course", "Think about one that fits your subjects."],
  [
    GraduationCap,
    "Another kind of school",
    "Consider a polytechnic, a college of education or a diploma. Some lead to university later through Direct Entry.",
  ],
  [
    RefreshCw,
    "JAMB again next year",
    <>
      Your{" "}
      <Link to="/practice" className={linkClass}>
        results here
      </Link>{" "}
      show which topics to start with.
    </>,
  ],
];

function AfterJamb() {
  return (
    <TextPage
      title="After JAMB"
      note="Checked on 22 December 2026, using the 2026 steps. JAMB may change them for 2027."
      wide
    >
      <div className="text-lg">
        <div className="grid items-center gap-8 lg:grid-cols-[2fr_3fr] lg:gap-12">
          <div>
            <p className="text-xl md:text-2xl">
              The exam is one step, not the last one. Here is what usually comes next, and where to
              do each thing officially.
            </p>
            <JumpTo parts={parts} />
          </div>
          <Campus className="rounded-3xl shadow-lift" />
        </div>

        <aside
          aria-labelledby="agents"
          className="mt-14 flex flex-col gap-5 rounded-3xl border-2 border-foreground p-6 sm:flex-row sm:items-center sm:p-8"
        >
          <Badge icon={ShieldAlert} className="bg-destructive text-destructive-foreground" />
          <div>
            <h2 id="agents" className="text-2xl font-bold">
              Protect yourself from fake agents
            </h2>
            <p className="mt-2 max-w-3xl">
              Nobody can sell you a higher score or a place. Never share your JAMB password or PIN
              with anyone, including a mentor or anyone from {site.name}.
            </p>
          </div>
        </aside>

        <div className="mt-16 grid gap-20 md:mt-24 md:gap-28">
          <Part id="result" title="Checking your result">
            <div className="mt-2 grid items-center gap-8 md:grid-cols-[1fr_15rem] md:gap-14">
              <Todo
                items={[
                  [
                    MessageSquareText,
                    <>
                      In 2026, candidates sent the word <strong>UTMERESULT</strong> to{" "}
                      <strong>55019</strong> or <strong>66019</strong>, from the phone number they
                      used to register. The network charges for this.
                    </>,
                  ],
                  [
                    Printer,
                    <>
                      Print your official result slip from <Efacility /> when JAMB opens printing.
                      There is a fee. Universities ask for this slip, not the text message.
                    </>,
                  ],
                ]}
              />
              <div className="mx-auto w-44 md:w-full">
                <TextMessage />
              </div>
            </div>
            <h3 className="mt-10 text-2xl font-bold">Your score is out of 400</h3>
            <ul className="mt-5 flex flex-col gap-1 overflow-hidden rounded-2xl sm:flex-row">
              {(
                [
                  ["Use of English", "bg-primary text-primary-foreground"],
                  ["Subject 2", "bg-cta text-cta-foreground"],
                  ["Subject 3", "bg-tint-strong text-foreground"],
                  ["Subject 4", "bg-foreground text-background"],
                ] as const
              ).map(([name, look]) => (
                <li
                  key={name}
                  className={cn(
                    "flex min-w-0 flex-1 items-baseline justify-between gap-3 px-4 py-4 sm:block",
                    look,
                  )}
                >
                  <span className="block text-base font-semibold">{name}</span>
                  <span className="block font-display text-2xl font-bold">
                    <span className="text-base">up to</span> 100
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-5 max-w-3xl">
              A good score depends on the course and university, so compare it with their own
              requirements.
            </p>
          </Part>

          <Part id="screening" title="Post-UTME and screening">
            <ul className="mt-6 grid gap-5 sm:grid-cols-2">
              {screening.map(([icon, name, text]) => (
                <li key={name} className="flex gap-5 rounded-2xl bg-tint p-6">
                  <Badge icon={icon} />
                  <div className="min-w-0">
                    <h3 className="text-xl font-bold">{name}</h3>
                    <p className="mt-1">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Part>

          <Part id="change" title="Changing your course or university">
            <ol className="mt-8 grid gap-8 md:grid-cols-3">
              {changing.map(([name, text], index) => (
                <li key={name} className="relative flex gap-5 md:block">
                  {index < changing.length - 1 ? (
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-8 left-[1.9rem] top-20 w-1 bg-tint-strong md:-right-8 md:bottom-auto md:left-16 md:top-10 md:h-1 md:w-auto"
                    />
                  ) : null}
                  <span
                    aria-hidden="true"
                    className="arch relative grid h-20 w-16 shrink-0 place-content-center bg-foreground pt-2 font-display text-3xl font-bold text-background"
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0 md:mt-4">
                    <h3 className="text-xl font-bold">{name}</h3>
                    <p className="mt-1">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Part>

          <Part id="admission" title="Following your admission">
            <div className="mt-2 grid items-center gap-8 md:grid-cols-[17rem_1fr] md:gap-14">
              <div className="mx-auto w-60 max-md:order-last md:w-full">
                <OfferLetter />
              </div>
              <Todo
                items={[
                  [
                    ClipboardCheck,
                    <>
                      Offers appear in JAMB’s admissions system, called <strong>CAPS</strong>. You
                      reach it by logging in to <Efacility /> and choosing to check your admission
                      status.
                    </>,
                  ],
                  [
                    FileCheck2,
                    "If you have an offer you want, accept it there before the deadline, then print your admission letter. Read it carefully first, because the course may not be the one you chose.",
                  ],
                  [
                    CalendarClock,
                    "If you are not sure, wait and ask someone you trust before you accept or reject.",
                  ],
                ]}
              />
            </div>
          </Part>

          <Part
            id="lower"
            title="If your score is lower than you hoped"
            className="rounded-3xl bg-tint p-6 sm:p-10"
          >
            <div className="mt-3 grid items-center gap-6 md:grid-cols-[1fr_15rem] md:gap-12">
              <div>
                <p className="text-xl">
                  This is disappointing, but it does not decide your future. Many people reach
                  university by a second route.
                </p>
                <p className="mt-4 font-semibold">
                  Talk to a teacher, a mentor or your family before you decide.
                </p>
              </div>
              <div className="mx-auto w-52 md:w-full">
                <Signpost />
              </div>
            </div>
            <ul className="mt-6 grid gap-5 sm:grid-cols-2">
              {routes.map(([icon, name, text]) => (
                <li key={name} className="flex gap-5 rounded-2xl bg-background p-6">
                  <Badge icon={icon} className="bg-cta text-cta-foreground" />
                  <div className="min-w-0">
                    <h3 className="text-xl font-bold">{name}</h3>
                    <p className="mt-1">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Part>

          <section aria-labelledby="official" className="flex flex-wrap items-center gap-5">
            <h2 id="official" className="mr-4 text-2xl font-bold">
              Official websites
            </h2>
            {(
              [
                ["JAMB", jamb],
                ["JAMB e-Facility", efacility],
              ] as const
            ).map(([name, href]) => (
              <a
                key={name}
                href={href}
                target="_blank"
                rel="noreferrer"
                className={buttonClass("outline")}
              >
                {name}
                <ArrowRight className="size-5 -rotate-45" aria-hidden="true" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ))}
          </section>
        </div>
      </div>
    </TextPage>
  );
}
