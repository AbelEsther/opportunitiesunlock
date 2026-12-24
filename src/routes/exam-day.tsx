import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Backpack,
  BellRing,
  BookX,
  BusFront,
  CalendarX2,
  Check,
  ClipboardList,
  ClockAlert,
  Fingerprint,
  Hand,
  Headphones,
  Moon,
  PenLine,
  Printer,
  Shirt,
  Smartphone,
  Sprout,
  Users,
  Watch,
  Wind,
  X,
  type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import studentImage from "@/assets/student-girl.webp";
import { Computer, Morning, Night, Slip } from "@/components/exam/Scenes";
import { ArchFrame } from "@/components/site/Door";
import { buttonClass } from "@/components/site/buttons";
import { OfficialLink } from "@/components/site/OfficialLink";
import { TextPage } from "@/components/site/TextPage";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

const title = `Exam-day guide | ${site.name}`;
const description = "What to do before and on your JAMB exam day, with a checklist to print.";

export const Route = createFileRoute("/exam-day")({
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
  component: ExamDay,
});

const checklist = [
  "I have my printed JAMB exam slip, and a copy to keep",
  "I know my exam date, time and centre",
  "I have visited the centre, or know how to get there",
  "I have planned my transport and a second way to get there",
  "I know when I need to leave home",
  "I have read JAMB’s latest list of what I can bring",
  "I will leave my watch, phone, electronic devices, pens and bag at home",
  "Someone at home knows where I am going",
  "I have eaten and slept well",
] as const;

const linkClass = "font-semibold text-primary underline underline-offset-4";
const steps = [
  ["week", "The week before"],
  ["night", "The night before"],
  ["bring", "What to bring"],
  ["centre", "At the centre"],
  ["test", "The computer test"],
  ["calm", "Staying calm"],
  ["checklist", "Your checklist"],
] as const;

function Part({
  id,
  title,
  className,
  children,
}: {
  id: string;
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn("scroll-mt-6", className)}>
      <h2 id={`${id}-title`} className="text-3xl font-bold md:text-4xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

const Badge = ({ icon: Icon, className }: { icon: LucideIcon; className?: string }) => (
  <span
    aria-hidden="true"
    className={cn(
      "arch grid h-14 w-11 shrink-0 place-content-center bg-primary pt-1 text-primary-foreground",
      className,
    )}
  >
    <Icon className="size-6" />
  </span>
);

/** Things to do, each with its own small door. */
function Todo({ items }: { items: readonly (readonly [LucideIcon, ReactNode])[] }) {
  return (
    <ul className="mt-6 grid gap-5">
      {items.map(([icon, text], index) => (
        <li key={index} className="flex items-center gap-4">
          <Badge icon={icon} />
          <span className="min-w-0">{text}</span>
        </li>
      ))}
    </ul>
  );
}

const leaveAtHome = [
  [Watch, "Wristwatch"],
  [Smartphone, "Mobile phone"],
  [Headphones, "Electronic devices"],
  [PenLine, "Pen or biro"],
  [Backpack, "Bag"],
] as const;

const rules = [
  [Fingerprint, "Fingerprint check", "It is compulsory at the centre."],
  [
    CalendarX2,
    "Missing your exam",
    "If you do not sit it on the date, at the time and at the centre on your slip, you will be marked absent and lose the right to sit it.",
  ],
  [
    BookX,
    "Subjects",
    "You cannot change your subjects at the centre. If one is wrong on your slip, contact JAMB before the day.",
  ],
] as const;

const arriving = [
  ["Arrive early", "Follow the arrival time on your slip."],
  ["Show your slip", "Officials will check it, and your fingerprint, before you go in."],
  ["If your fingerprint does not work", "Tell an official at once. Do not leave."],
  ["Take your seat", "Sit where you are told and wait for instructions."],
] as const;

const keys = [
  ["A B C D", "choose an answer"],
  ["N", "goes to the next question"],
  ["P", "goes to the previous one"],
  ["S", "submits. Press it only when you have finished everything"],
  ["R", "takes you back if you pressed S by mistake"],
] as const;

/** A guide for the two hours. The minutes are rounded. */
const minutes = [
  ["Use of English", 40, "bg-primary text-primary-foreground"],
  ["Subject 2", 27, "bg-cta text-cta-foreground"],
  ["Subject 3", 27, "bg-tint-strong text-foreground"],
  ["Subject 4", 27, "bg-foreground text-background"],
] as const;

const calm = [
  [Wind, "If your mind goes blank, breathe out slowly, then move to an easier question."],
  [Hand, "If your computer has a problem, raise your hand straight away."],
  [Users, "Do not worry about how fast other people are working."],
  [Sprout, "One hard question is only one question."],
] as const;

function ExamDay() {
  const [done, setDone] = useState<readonly string[]>([]);
  return (
    <TextPage title="Exam-day guide" wide>
      <div className="text-lg">
        <div className="grid items-center gap-8 lg:grid-cols-[2fr_3fr] lg:gap-12 print:hidden">
          <div>
            <p className="text-xl md:text-2xl">
              A calm day starts before the day itself. Use this guide in the last week, and print
              the checklist at the end.
            </p>
            <nav aria-label="On this page" className="mt-6 flex flex-wrap gap-2">
              {steps.map(([id, name]) => (
                <a
                  key={id}
                  href={`#${id}`}
                  className="inline-flex min-h-11 items-center rounded-full border-2 border-foreground px-4 text-base font-semibold hover:bg-secondary"
                >
                  {name}
                </a>
              ))}
            </nav>
          </div>
          <Morning className="rounded-3xl shadow-lift" />
        </div>

        <div className="mt-16 grid gap-20 md:mt-24 md:gap-28 print:hidden">
          <Part id="week" title="The week before">
            <div className="mt-2 grid items-center gap-8 md:grid-cols-[1fr_15rem] md:gap-14">
              <Todo
                items={[
                  [
                    Printer,
                    "Print your exam slip from JAMB’s website and check your name, date, time and centre.",
                  ],
                  [
                    BusFront,
                    "Find your centre. If you can, travel there once at the same time of day.",
                  ],
                  [
                    ClockAlert,
                    <>
                      Take a full{" "}
                      <Link to="/mock-exam" className={linkClass}>
                        mock exam
                      </Link>
                      , with the clock running.
                    </>,
                  ],
                  [ClipboardList, "Go over your weak topics lightly. Do not start new ones."],
                ]}
              />
              <ArchFrame
                src={studentImage}
                alt="A student in school uniform writes in an exercise book"
                className="mx-auto w-44 md:w-full"
              />
            </div>
          </Part>

          <Part
            id="night"
            title="The night before"
            className="rounded-3xl bg-deep p-6 text-deep-foreground sm:p-10"
          >
            <div className="mt-2 grid items-center gap-8 lg:grid-cols-2 lg:gap-12">
              <ul className="mt-4 grid gap-5">
                {(
                  [
                    [Shirt, "Put your slip and your clothes where you can see them."],
                    [BellRing, "Set two alarms, or ask someone to wake you."],
                    [
                      Moon,
                      "Stop studying early and sleep. Rest will help you more than one more hour.",
                    ],
                  ] as const
                ).map(([icon, text]) => (
                  <li key={text} className="flex items-center gap-4">
                    <Badge icon={icon} className="bg-cta text-cta-foreground" />
                    <span className="min-w-0">{text}</span>
                  </li>
                ))}
              </ul>
              <div className="overflow-hidden rounded-2xl">
                <Night />
              </div>
            </div>
          </Part>

          <Part id="bring" title="What to bring">
            <div className="mt-6 grid items-center gap-6 rounded-3xl bg-tint p-6 sm:grid-cols-[14rem_1fr] sm:gap-10 sm:p-8">
              <div className="mx-auto w-48 sm:w-full">
                <Slip />
              </div>
              <div>
                <h3 className="text-2xl font-bold">Your printed JAMB exam slip</h3>
                <p className="mt-2">
                  You need it to enter the exam. Keep a copy too, in case you need to look something
                  up later.
                </p>
                <p className="mt-3">
                  Read your slip carefully, in case JAMB asks you to bring anything else.
                </p>
              </div>
            </div>
            <h3 className="mt-12 text-2xl font-bold">Leave these at home</h3>
            <p className="mt-2">Do not bring any of these to the examination centre:</p>
            <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {leaveAtHome.map(([Icon, name]) => (
                <li
                  key={name}
                  className="grid content-start justify-items-center gap-3 rounded-2xl border-2 border-input px-3 py-6 text-center font-semibold"
                >
                  <span className="relative grid size-20 place-content-center rounded-full bg-tint">
                    <Icon className="size-10" strokeWidth={1.6} aria-hidden="true" />
                    <span
                      aria-hidden="true"
                      className="absolute -right-1 -top-1 grid size-8 place-content-center rounded-full bg-destructive text-destructive-foreground"
                    >
                      <X className="size-5" strokeWidth={3} />
                    </span>
                  </span>
                  {name}
                </li>
              ))}
            </ul>
            <div className="mt-6 grid max-w-3xl gap-3">
              <p>
                Electronic devices include calculators, earpieces, cameras, storage devices, smart
                glasses and smart rings.
              </p>
              <p>
                Lists published for 2026 also included books and paper, jewellery, bank cards and
                purses. Leave those at home too.
              </p>
              <p className="[&_a]:font-semibold [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4">
                Check the current rules on{" "}
                <OfficialLink href="https://www.jamb.gov.ng">JAMB’s website</OfficialLink> in the
                week of your exam. If you use glasses, a hearing aid, medicine or anything else you
                need for your health, ask JAMB about it well before the day.
              </p>
            </div>
            <h3 className="mt-12 text-2xl font-bold">Rules to know</h3>
            <ul className="mt-6 grid gap-5 lg:grid-cols-3">
              {rules.map(([icon, name, text]) => (
                <li key={name} className="rounded-2xl border-2 border-input p-6">
                  <Badge icon={icon} className="bg-cta text-cta-foreground" />
                  <h4 className="mt-4 text-xl font-bold">{name}</h4>
                  <p className="mt-2">{text}</p>
                </li>
              ))}
            </ul>
          </Part>

          <Part id="centre" title="At the centre">
            <ol className="mt-8 grid gap-8 md:grid-cols-4 md:gap-6">
              {arriving.map(([name, text], index) => (
                <li key={name} className="relative flex gap-5 md:block">
                  {index < arriving.length - 1 ? (
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-8 left-[1.9rem] top-20 w-1 bg-tint-strong md:-right-6 md:bottom-auto md:left-16 md:top-10 md:h-1 md:w-auto"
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

          <Part id="test" title="How the computer test works">
            <div className="mt-6 grid items-center gap-8 lg:grid-cols-2 lg:gap-12">
              <div className="rounded-3xl bg-tint p-5 sm:p-8">
                <Computer />
              </div>
              <div>
                <dl className="flex flex-wrap gap-x-10 gap-y-3">
                  {[
                    ["2", "hours"],
                    ["180", "questions"],
                    ["4", "subjects"],
                  ].map(([value, name]) => (
                    <div key={name} className="flex flex-col-reverse">
                      <dt className="font-semibold">{name}</dt>
                      <dd className="font-display text-5xl font-bold">{value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-5">
                  That is 60 questions in Use of English and 40 in each of your other three
                  subjects. You can move between subjects.
                </p>
              </div>
            </div>
            <h3 className="mt-10 text-2xl font-bold">Keys you can use instead of the mouse</h3>
            <ul className="mt-5 grid gap-x-10 gap-y-4 lg:grid-cols-2">
              {keys.map(([key, does]) => (
                <li key={key} className="flex items-center gap-4">
                  <span className="flex shrink-0 gap-1.5">
                    {key.split(" ").map((one) => (
                      <kbd
                        key={one}
                        className="grid size-11 place-content-center rounded-lg border-2 border-b-[5px] border-foreground bg-background font-display text-xl font-bold"
                      >
                        {one}
                      </kbd>
                    ))}
                  </span>
                  <span className="min-w-0">{does}.</span>
                </li>
              ))}
            </ul>
            <p className="mt-5">
              Read the instructions on the screen first, in case anything has changed.
            </p>

            <h3 className="mt-12 text-2xl font-bold">Managing your time</h3>
            <p className="mt-2">You have about 40 seconds for each question. As a guide:</p>
            <ul className="mt-5 flex flex-col gap-1 overflow-hidden rounded-2xl sm:flex-row">
              {minutes.map(([name, length, look]) => (
                <li
                  key={name}
                  style={{ flexGrow: length }}
                  className={cn(
                    "flex min-w-0 basis-0 items-baseline justify-between gap-3 px-4 py-4 sm:block",
                    look,
                  )}
                >
                  <span className="block text-base font-semibold">{name}</span>
                  <span className="block font-display text-2xl font-bold">
                    {length} <span className="text-base">min</span>
                  </span>
                </li>
              ))}
            </ul>
            <ul className="mt-5 grid gap-3">
              {[
                "Answer the ones you know first. Come back to the hard ones.",
                "Keep the last few minutes to check for questions you missed.",
              ].map((text) => (
                <li key={text} className="flex gap-3">
                  <Check className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
                  {text}
                </li>
              ))}
            </ul>
          </Part>

          <Part id="calm" title="Staying calm">
            <ul className="mt-6 grid gap-5 sm:grid-cols-2">
              {calm.map(([icon, text]) => (
                <li key={text} className="flex items-center gap-5 rounded-2xl bg-tint p-6">
                  <Badge icon={icon} />
                  <span className="min-w-0 font-semibold">{text}</span>
                </li>
              ))}
            </ul>
          </Part>
        </div>

        <Part
          id="checklist"
          title="Your checklist"
          className="mt-20 rounded-3xl border-2 border-foreground p-6 sm:p-10 md:mt-28 print:mt-0 print:border-0 print:p-0"
        >
          <div className="print:hidden">
            <p role="status" className="mt-3 font-semibold">
              {done.length === checklist.length
                ? "Everything is ticked. You are ready."
                : `${done.length} of ${checklist.length} ready`}
            </p>
            <div
              aria-hidden="true"
              className="mt-2 h-3 max-w-md overflow-hidden rounded-full bg-secondary"
            >
              <div
                className="h-full rounded-full bg-cta transition-[width] motion-reduce:transition-none"
                style={{ width: `${(done.length / checklist.length) * 100}%` }}
              />
            </div>
          </div>
          <ul className="mt-6 grid gap-x-10 gap-y-2 lg:grid-cols-2 print:block">
            {checklist.map((item) => (
              <li key={item}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1">
                  <input
                    type="checkbox"
                    className="size-6 shrink-0 accent-primary"
                    checked={done.includes(item)}
                    onChange={() =>
                      setDone(
                        done.includes(item) ? done.filter((one) => one !== item) : [...done, item],
                      )
                    }
                  />
                  {item}
                </label>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className={buttonClass("cta", "mt-6 print:hidden")}
            onClick={() => window.print()}
          >
            <Printer className="size-5" aria-hidden="true" />
            Print the checklist
          </button>
        </Part>
        <p className="mt-10 print:hidden">
          See{" "}
          <Link to="/key-dates" className={linkClass}>
            key dates
          </Link>
          , or read what happens{" "}
          <Link to="/after-jamb" className={linkClass}>
            after JAMB
          </Link>
          .
        </p>
      </div>
    </TextPage>
  );
}
