import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  CircleHelp,
  Dices,
  type LucideIcon,
  MessagesSquare,
  NotebookPen,
  Printer,
  Repeat,
  RotateCcw,
  Sparkles,
  SquareCheckBig,
} from "lucide-react";

import { OpenBook } from "@/components/exam/OpenBook";
import { buttonClass } from "@/components/site/buttons";
import { TextPage } from "@/components/site/TextPage";
import { BOOK_QUESTIONS, READING_TOPIC, readingText } from "@/lib/jamb/reading-text";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";
import { ENGLISH } from "@/lib/study/subjects";

const title = `${readingText.title}: JAMB ${readingText.year} reading text | ${site.name}`;
const description = `The JAMB ${readingText.year} reading text for Use of English is ${readingText.title} by ${readingText.author}. How to get it and how to read it well.`;

export const Route = createFileRoute("/reading-text")({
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
  component: ReadingText,
});

const columns = ["Chapter", "What happened", "Who was in it", "New words", "What I felt"] as const;
const ROWS = 6;

const actions = [
  {
    icon: SquareCheckBig,
    name: "Take the quiz",
    text: `${BOOK_QUESTIONS} questions on the whole story. Each answer tells you which chapter to go back to.`,
    button: "Start the quiz",
    link: { to: "/practice/wounds-to-wings" },
    look: "bg-cta text-cta-foreground",
  },
  {
    icon: Dices,
    name: "Play the game",
    text: "Ten questions a round. How well do you know the story? You need an account to play.",
    button: `Open the ${site.gamesLabel}`,
    link: { to: "/game-room" },
    look: "bg-tint-strong text-foreground",
  },
  {
    icon: Sparkles,
    name: `Ask the ${site.tutorLabel}`,
    text: "It explains the story, characters and themes in simple words, from our study notes. You need an account to use it.",
    button: "Ask about the book",
    link: { to: "/study-tutor", search: { subject: ENGLISH, topic: READING_TOPIC } },
    look: "bg-primary text-primary-foreground",
  },
] as const;

const tips: readonly (readonly [LucideIcon, string, string])[] = [
  [BookOpen, "Read it once for the story", "Do not stop to memorise. Enjoy it."],
  [
    Repeat,
    "Read it again slowly",
    "After each chapter, close the book and say what happened in your own words.",
  ],
  [NotebookPen, "Keep a record", "Write down people, places, important events and new words."],
  [CircleHelp, "Ask why", "Why did this person do that? How did it change them?"],
  [MessagesSquare, "Talk about it", "Explaining a chapter to a friend helps you remember it."],
  [RotateCcw, "Go back before the exam", "Use your record to find the parts you forgot."],
];

function ReadingText() {
  return (
    <TextPage title={`JAMB ${readingText.year} reading text`} wide>
      <div className="grid gap-16 text-lg md:gap-20 print:hidden">
        <section className="on-colour grid items-center gap-6 overflow-hidden rounded-3xl bg-deep px-6 py-8 text-deep-foreground sm:px-10 md:grid-cols-[3fr_2fr] md:py-10">
          <div>
            <h2 className="text-4xl font-extrabold leading-tight sm:text-5xl lg:text-6xl">
              {readingText.title}
            </h2>
            <p className="mt-3 text-xl">by {readingText.author}</p>
            <p className="mt-1">Published by {readingText.publisher}</p>
            <p className="mt-6 max-w-xl">
              Every UTME candidate reads this book for Use of English, whatever course they choose.
              It replaces {readingText.replaces}, so do not prepare from notes on the old book.
            </p>
          </div>
          <OpenBook className="mx-auto w-full max-w-sm" />
        </section>

        <section aria-labelledby="practise">
          <h2 id="practise" className="text-3xl font-bold md:text-4xl">
            Read it, then test yourself
          </h2>
          <ul className="mt-6 grid gap-5 lg:grid-cols-3">
            {actions.map(({ icon: Icon, name, text, button, link, look }) => (
              <li key={name} className="flex flex-col rounded-2xl border-2 border-input p-6">
                <span
                  aria-hidden="true"
                  className={cn("arch grid h-14 w-11 place-content-center pt-1", look)}
                >
                  <Icon className="size-6" />
                </span>
                <h3 className="mt-4 text-xl font-bold">{name}</h3>
                <p className="mb-6 mt-2">{text}</p>
                <Link {...link} className={buttonClass("outline", "mt-auto self-start")}>
                  {button}
                  <ArrowRight className="size-5" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <div className="grid items-start gap-12 lg:grid-cols-[3fr_2fr] lg:gap-14">
          <section aria-labelledby="chapters">
            <h2 id="chapters" className="text-3xl font-bold md:text-4xl">
              The {readingText.chapters.length} chapters
            </h2>
            <ol className="mt-6 grid gap-x-8 gap-y-3 sm:grid-flow-col sm:grid-rows-6">
              {readingText.chapters.map((name, index) => (
                <li key={name} className="flex items-center gap-4">
                  <span
                    aria-hidden="true"
                    className="arch grid h-12 w-10 shrink-0 place-content-center bg-tint-strong pt-1 font-display text-lg font-bold"
                  >
                    {index + 1}
                  </span>
                  <span className="min-w-0 font-semibold">{name}</span>
                </li>
              ))}
            </ol>
          </section>
          <section aria-labelledby="copy" className="rounded-3xl bg-tint p-6 sm:p-8">
            <h2 id="copy" className="text-2xl font-bold">
              Getting your copy
            </h2>
            <ul className="mt-4 grid list-disc gap-3 pl-5">
              <li>
                Candidates are reported to receive one at their JAMB-accredited centre after they
                register. Ask for yours before you leave.
              </li>
              <li>
                Check that it is the book itself. Some booklets with a similar cover contain only
                notes and questions.
              </li>
              <li>
                JAMB owns this book, and it may not be copied or shared without permission, so you
                cannot download it here. Other “free PDF” downloads may be illegal copies,
                incomplete or unsafe.
              </li>
            </ul>
          </section>
        </div>

        <section aria-labelledby="tips">
          <h2 id="tips" className="text-3xl font-bold md:text-4xl">
            Reading it well
          </h2>
          <ul className="mt-6 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
            {tips.map(([Icon, name, text]) => (
              <li key={name} className="flex gap-4">
                <span
                  aria-hidden="true"
                  className="arch grid h-14 w-11 shrink-0 place-content-center bg-primary pt-1 text-primary-foreground"
                >
                  <Icon className="size-6" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-xl font-bold">{name}</h3>
                  <p className="mt-1">{text}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-8 max-w-3xl">
            If reading is hard work, try short sessions of 10 to 15 minutes, or take turns reading
            aloud with someone. If a part of the story upsets you, take a break and talk to someone
            you trust.
          </p>
        </section>

        <section
          aria-labelledby="record"
          className="grid items-center gap-8 rounded-3xl border-2 border-foreground p-6 sm:p-10 lg:grid-cols-2"
        >
          <div>
            <h2 id="record" className="text-3xl font-bold">
              Your reading record
            </h2>
            <p className="mt-3">
              Print one sheet for every {ROWS} chapters, or copy the headings into a notebook.
            </p>
            <button
              type="button"
              className={buttonClass("cta", "mt-6")}
              onClick={() => window.print()}
            >
              <Printer className="size-5" aria-hidden="true" />
              Print the reading record
            </button>
          </div>
          <div
            aria-hidden="true"
            className="grid grid-cols-5 overflow-hidden rounded-xl border-2 border-input text-xs font-semibold max-sm:hidden"
          >
            {columns.map((name) => (
              <span key={name} className="bg-tint px-2 py-3">
                {name}
              </span>
            ))}
            {Array.from({ length: 15 }, (_, cell) => (
              <span
                key={cell}
                className={cn("h-11 border-t border-input", cell % 5 > 0 && "border-l")}
              />
            ))}
          </div>
        </section>

        <p>
          If you take Literature in English, you also have a separate list of texts. Find it in the
          syllabus for that subject.
        </p>
      </div>

      <section className="hidden print:block" aria-hidden="true">
        <p className="mb-4 text-base">
          My reading record for {readingText.title} by {readingText.author}. Name:
          ______________________
        </p>
        <table className="w-full table-fixed border-collapse text-left text-sm">
          <thead>
            <tr>
              {columns.map((name) => (
                <th key={name} className="border border-foreground p-2">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: ROWS }, (_, row) => (
              <tr key={row} className="h-28">
                {columns.map((name) => (
                  <td key={name} className="border border-foreground" />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </TextPage>
  );
}
