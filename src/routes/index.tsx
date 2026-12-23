import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarDays,
  ClipboardCheck,
  ExternalLink,
  MessagesSquare,
  PencilLine,
  type LucideIcon,
} from "lucide-react";

import mentorImage from "@/assets/mentor.webp";
import studentBoyImage from "@/assets/student-boy.webp";
import studentGirlImage from "@/assets/student-girl.webp";
import { buttonClass } from "@/components/site/buttons";
import { ArchFrame, Door } from "@/components/site/Door";
import {
  MentorPreview,
  PracticePreview,
  ProgressPreview,
  TimetablePreview,
  weekPlan,
} from "@/components/site/previews";
import { Reveal } from "@/components/site/Reveal";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { site } from "@/lib/site";

const title = `${site.name} | ${site.tagline}`;
const description =
  "Find out where you stand, follow a study plan made for you, and prepare for JAMB with a mentor beside you.";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const steps: { title: string; text: string; icon: LucideIcon }[] = [
  {
    title: "Take the readiness test",
    text: "A short test in your subjects shows where you stand today.",
    icon: ClipboardCheck,
  },
  {
    title: "Get your study plan",
    text: "Your results shape a weekly plan and timetable made for you.",
    icon: CalendarDays,
  },
  {
    title: "Practise and join quizzes or classes",
    text: "Work through JAMB-style questions and a quiz each week. Live classes will follow.",
    icon: PencilLine,
  },
  {
    title: "Get mentor feedback",
    text: "A real mentor looks at your progress and tells you what to do next.",
    icon: MessagesSquare,
  },
];

const formatFacts = [
  { figure: "180", label: "questions" },
  { figure: "2", label: "hours" },
  { figure: "4", label: "subjects" },
] as const;

const subjectSplit = [
  { name: "Use of English", questions: 60 },
  { name: "Subject 2", questions: 40 },
  { name: "Subject 3", questions: 40 },
  { name: "Subject 4", questions: 40 },
] as const;

const mentorDuties = [
  "Look at a student's weekly progress and quiz results.",
  "Give clear, kind feedback on what to work on next.",
  "Encourage students and help them keep to their plan.",
] as const;

const faqs = [
  {
    question: "Who is it for?",
    answer:
      "Students in Nigeria who are preparing for JAMB and want a clear plan, regular practice and someone to guide them.",
  },
  { question: "What does it cost?", answer: site.cost },
  {
    question: "How does the readiness test work?",
    answer:
      "You answer JAMB-style questions in your subjects. Your results show your stronger and weaker areas, and we use them to build your weekly plan.",
  },
  {
    question: "Can I use it on my phone?",
    answer: "Yes. The site is designed for phones first and also works on tablets and computers.",
  },
  {
    question: "How are mentors approved?",
    answer:
      "Everyone who wants to mentor applies first, and we review each application before a mentor is matched with students.",
  },
  {
    question: "Is this an official JAMB website?",
    answer: `No. ${site.independence}`,
  },
] as const;

function Eyebrow({ children }: { children: string }) {
  return (
    <p className="mb-4 inline-flex items-center gap-2 text-sm font-bold uppercase tracking-[0.14em] text-primary">
      <span className="arch inline-block h-4 w-3 bg-cta" aria-hidden="true" />
      {children}
    </p>
  );
}

function Hero() {
  return (
    <section className="overflow-hidden bg-tint">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-0 pt-12 sm:px-6 md:pt-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-8 lg:pt-20">
        <div className="lg:pb-20">
          <Eyebrow>{site.tagline}</Eyebrow>
          <h1 className="text-[2.75rem] font-extrabold sm:text-6xl lg:text-7xl">
            Your place at university starts here.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground md:text-xl">
            A mentorship programme for students in Nigeria who are preparing for JAMB. Find out
            where you stand, follow a study plan made for you, and prepare with a mentor beside you.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/join" className={buttonClass("cta", "min-h-14 px-7 text-lg")}>
              {site.studentLabel}
              <ArrowRight className="size-5" aria-hidden="true" />
            </Link>
            <Link to="/become-a-mentor" className={buttonClass("outline", "min-h-14 px-7 text-lg")}>
              {site.mentorLabel}
            </Link>
          </div>
          <p className="mt-6 text-muted-foreground">{site.independence}</p>
        </div>

        <div data-example="" className="mx-auto w-full max-w-[21rem] sm:max-w-sm lg:max-w-md">
          <Door when="load" className="aspect-[5/7]">
            <div className="flex h-full flex-col px-[15%] pb-[6%] pt-[24%]">
              <p className="text-center text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
                Example
              </p>
              <p className="mt-1 text-center font-display text-xl font-bold sm:text-2xl">
                My weekly plan
              </p>
              <ul className="mt-4 grid flex-1 content-start gap-2 sm:gap-2.5">
                {weekPlan.map((item, index) => (
                  <li
                    key={item.day}
                    className="grid grid-cols-[2.25rem_minmax(0,1fr)] items-center gap-2 rounded-lg bg-secondary px-2 py-1.5 sm:px-3 sm:py-2"
                  >
                    <span
                      className={
                        index === weekPlan.length - 1
                          ? "rounded-md bg-cta py-1 text-center text-xs font-bold text-cta-foreground"
                          : "rounded-md bg-primary py-1 text-center text-xs font-bold text-primary-foreground"
                      }
                    >
                      {item.day}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold leading-tight">
                        {item.subject}
                      </span>
                      <span className="block truncate text-xs leading-tight text-muted-foreground">
                        {item.task}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </Door>
          <div className="-mx-6 h-3 rounded-t-sm bg-deep" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-28">
      <Reveal className="max-w-2xl">
        <Eyebrow>How it works</Eyebrow>
        <h2 className="text-4xl font-bold md:text-5xl">Four doors between you and exam day.</h2>
        <p className="mt-4 text-lg text-muted-foreground">
          Each step opens the next. Start with where you are, and keep going one week at a time.
        </p>
      </Reveal>

      <ol className="relative mt-14 grid gap-10 lg:grid-cols-4 lg:gap-6">
        <span
          className="absolute bottom-8 left-12 top-8 border-l-2 border-dashed border-primary/50 lg:bottom-auto lg:left-[10%] lg:right-[10%] lg:top-28 lg:border-l-0 lg:border-t-2"
          aria-hidden="true"
        />
        {steps.map((step, index) => (
          <li
            key={step.title}
            className={`relative grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-5 lg:block ${
              index % 2 === 1 ? "lg:mt-12" : ""
            }`}
          >
            <Door className="aspect-[3/4] bg-tint" frameClassName="w-24 lg:mx-auto lg:w-40">
              <div className="flex h-full flex-col items-center justify-center gap-1 pt-[18%] lg:gap-2">
                <span className="font-display text-3xl font-extrabold leading-none text-primary lg:text-5xl">
                  {index + 1}
                </span>
                <step.icon className="size-5 lg:size-8" aria-hidden="true" />
              </div>
            </Door>
            <div className="lg:mt-6 lg:text-center">
              <h3 className="text-xl font-bold lg:text-2xl">{step.title}</h3>
              <p className="mt-2 text-muted-foreground">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Features() {
  return (
    <section id="features" className="bg-tint">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-28">
        <Reveal className="max-w-2xl">
          <Eyebrow>Features</Eyebrow>
          <h2 className="text-4xl font-bold md:text-5xl">Everything you need, behind one door.</h2>
        </Reveal>

        {/* Study plan and timetable */}
        <Reveal className="mt-14 grid items-center gap-8 lg:grid-cols-[5fr_7fr] lg:gap-14">
          <div>
            <h3 className="text-3xl font-bold md:text-4xl">
              <Link to="/study-plan" className="underline-offset-4 hover:underline">
                Study plan and timetable
              </Link>
            </h3>
            <p className="mt-4 text-lg text-muted-foreground">
              See what to study each day of the week, built around your subjects and the areas you
              most need to improve.
            </p>
            <Link to="/study-plan" className={buttonClass("cta", "mt-6")}>
              See my study plan
              <ArrowRight className="size-5" aria-hidden="true" />
            </Link>
          </div>
          <Link
            to="/study-plan"
            aria-label="Go to the study plan page"
            className="block min-w-0 rounded-3xl transition-transform hover:-translate-y-1 motion-reduce:transform-none"
          >
            <TimetablePreview />
          </Link>
        </Reveal>

        {/* JAMB-style practice */}
        <Reveal className="mt-20 grid items-end gap-8 md:mt-28 lg:grid-cols-[7fr_5fr] lg:gap-14">
          <div className="order-2 min-w-0 lg:order-1">
            <Link
              to="/practice"
              aria-label="Go to the practice page"
              className="block rounded-3xl transition-transform hover:-translate-y-1 motion-reduce:transform-none"
            >
              <PracticePreview />
            </Link>
          </div>
          <div className="order-1 lg:order-2">
            {/* The heading and buttons lead to the same place, so keyboards skip the picture. */}
            <Link
              to="/practice"
              tabIndex={-1}
              aria-hidden="true"
              className="mb-8 hidden w-56 lg:block"
            >
              <ArchFrame src={studentBoyImage} alt="" />
            </Link>
            <h3 className="text-3xl font-bold md:text-4xl">
              <Link to="/practice" className="underline-offset-4 hover:underline">
                JAMB-style practice
              </Link>
            </h3>
            <p className="mt-4 text-lg text-muted-foreground">
              Practise with timed questions set out like the real exam, then take a quiz each week
              to see what has stuck.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/practice" className={buttonClass("cta")}>
                Start practising
                <ArrowRight className="size-5" aria-hidden="true" />
              </Link>
              <Link to="/mock-exam" className={buttonClass("outline")}>
                {site.mockLabel}
              </Link>
            </div>
          </div>
        </Reveal>

        {/* My Progress and Mentor support */}
        <div className="mt-20 grid gap-14 md:mt-28 lg:grid-cols-2 lg:gap-10">
          <Reveal>
            <h3 className="text-3xl font-bold md:text-4xl">My Progress</h3>
            <p className="mb-6 mt-4 text-lg text-muted-foreground">
              Watch your scores in each subject and know exactly which topic to tackle next.
            </p>
            <ProgressPreview />
          </Reveal>
          <Reveal className="lg:mt-20">
            <h3 className="text-3xl font-bold md:text-4xl">Mentor support</h3>
            <p className="mb-6 mt-4 text-lg text-muted-foreground">
              A real person follows your progress, answers your questions and keeps you going.
            </p>
            <MentorPreview />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function FormatStrip() {
  return (
    <section
      aria-labelledby="format-heading"
      className="on-colour bg-primary text-primary-foreground"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
        <Reveal>
          <h2 id="format-heading" className="max-w-2xl text-3xl font-bold md:text-4xl">
            Know the exam before you sit it.
          </h2>
          <dl className="mt-10 grid grid-cols-[1.7fr_1fr_1fr] gap-4 border-y border-primary-foreground/30 py-8">
            {formatFacts.map((fact) => (
              <div key={fact.label} className="flex flex-col-reverse">
                <dt className="text-base font-medium sm:text-xl">{fact.label}</dt>
                <dd className="font-display text-5xl font-extrabold leading-none sm:text-8xl lg:text-9xl">
                  {fact.figure}
                </dd>
              </div>
            ))}
          </dl>
          <ul className="mt-8 grid gap-2 sm:flex" aria-label="Questions in each subject">
            {subjectSplit.map((subject, index) => (
              <li
                key={subject.name}
                style={{ flexGrow: subject.questions, flexBasis: 0 }}
                className={`flex items-baseline justify-between gap-3 rounded-xl px-4 py-3 sm:block ${
                  index === 0 ? "bg-cta text-cta-foreground" : "bg-deep text-deep-foreground"
                }`}
              >
                <span className="font-medium">{subject.name}</span>
                <span className="block font-display text-2xl font-bold">
                  {subject.questions} <span className="text-base font-medium">questions</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-lg">
            60 questions for Use of English and 40 for each of your other three subjects.
          </p>
        </Reveal>
      </div>
    </section>
  );
}

function ForMentors() {
  return (
    <section id="for-mentors" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-28">
      <Reveal className="grid items-center gap-10 md:grid-cols-[4fr_6fr] md:gap-16">
        <ArchFrame
          src={mentorImage}
          alt="Illustration of a mentor going through an exercise book with a student"
          className="mx-auto w-full max-w-64 md:max-w-none"
        />
        <div>
          <Eyebrow>For mentors</Eyebrow>
          <h2 className="text-4xl font-bold md:text-5xl">Hold the door open for a student.</h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Mentors give students the steady guidance that a timetable alone cannot. Here is what
            you would do.
          </p>
          <ul className="mt-6 grid gap-4">
            {mentorDuties.map((duty) => (
              <li key={duty} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 text-lg">
                <span className="arch mt-1.5 h-5 w-3.5 bg-primary" aria-hidden="true" />
                {duty}
              </li>
            ))}
          </ul>
          <Link to="/become-a-mentor" className={buttonClass("cta", "mt-8 min-h-14 px-7 text-lg")}>
            {site.mentorLabel}
            <ArrowRight className="size-5" aria-hidden="true" />
          </Link>
        </div>
      </Reveal>
    </section>
  );
}

function Faqs() {
  return (
    <section id="faqs" className="bg-tint">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 md:py-28 lg:grid-cols-[4fr_7fr] lg:gap-16">
        <Reveal>
          <Eyebrow>FAQs</Eyebrow>
          <h2 className="text-4xl font-bold md:text-5xl">Questions, answered.</h2>
          <p className="mt-4 text-lg text-muted-foreground">
            For the official subjects and topics, see the{" "}
            <a
              href={site.syllabusUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-4"
            >
              JAMB syllabus
              <ExternalLink className="size-4" aria-hidden="true" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
            .
          </p>
        </Reveal>
        <Reveal>
          <Accordion type="single" collapsible className="rounded-2xl border bg-card px-5 sm:px-7">
            {faqs.map((faq) => (
              <AccordionItem key={faq.question} value={faq.question} className="last:border-b-0">
                <AccordionTrigger className="gap-4 py-5 font-display text-lg font-semibold sm:text-xl [&>svg]:size-5 [&>svg]:text-foreground">
                  {faq.question}
                </AccordionTrigger>
                <AccordionContent className="pb-5 text-base text-muted-foreground">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Reveal>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="on-colour overflow-hidden bg-deep text-deep-foreground">
      <div className="mx-auto grid max-w-6xl items-end gap-10 px-4 pt-16 sm:px-6 md:grid-cols-[6fr_4fr] md:pt-24">
        <Reveal className="md:pb-24">
          <h2 className="text-4xl font-bold md:text-6xl">The door is open. Step through.</h2>
          <p className="mt-5 max-w-xl text-lg text-deep-foreground/85">
            Take the readiness test, get your plan and start preparing with a mentor beside you.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/join" className={buttonClass("cta", "min-h-14 px-7 text-lg")}>
              {site.joinLabel}
              <ArrowRight className="size-5" aria-hidden="true" />
            </Link>
            <Link to="/become-a-mentor" className={buttonClass("light", "min-h-14 px-7 text-lg")}>
              {site.mentorLabel}
            </Link>
          </div>
        </Reveal>
        <div className="arch mx-auto w-full max-w-64 bg-cta p-[1.2%] pb-0 md:max-w-none">
          <img
            src={studentGirlImage}
            alt="Illustration of a student writing in her notebook"
            width={720}
            height={960}
            loading="lazy"
            data-decorative=""
            decoding="async"
            className="arch aspect-[3/4] w-full object-cover"
          />
        </div>
      </div>
    </section>
  );
}

function Index() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <Hero />
        <HowItWorks />
        <Features />
        <FormatStrip />
        <ForMentors />
        <Faqs />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
