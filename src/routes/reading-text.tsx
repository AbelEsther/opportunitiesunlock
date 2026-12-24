import { createFileRoute, Link } from "@tanstack/react-router";
import { Printer } from "lucide-react";

import { buttonClass } from "@/components/site/buttons";
import { TextPage } from "@/components/site/TextPage";
import { BOOK_QUESTIONS, readingText } from "@/lib/jamb/reading-text";
import { site } from "@/lib/site";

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

function ReadingText() {
  return (
    <TextPage title={`JAMB ${readingText.year} reading text`}>
      <div className="contents print:hidden">
        <div className="rounded-2xl bg-deep px-6 py-8 text-deep-foreground">
          <p className="font-display text-4xl font-extrabold leading-tight md:text-5xl">
            {readingText.title}
          </p>
          <p className="mt-3 text-xl">by {readingText.author}</p>
          <p className="mt-1">Published by {readingText.publisher}</p>
        </div>
        <p>
          Every UTME candidate reads this book for Use of English, whatever course they choose. It
          replaces {readingText.replaces}, so do not prepare from notes on the old book.
        </p>
        <p>
          If you take Literature in English, you also have a separate list of texts. Find it in the
          syllabus for that subject.
        </p>

        <h2>Getting your copy</h2>
        <ul>
          <li>
            Candidates are reported to receive a copy at their JAMB-accredited centre after they
            register. Ask for yours before you leave.
          </li>
          <li>
            Check that you have the book itself. Some booklets with a similar cover contain only
            notes and questions.
          </li>
          <li>
            JAMB owns this book, and it may not be copied or shared without permission. That is why
            you cannot download it here. Other “free PDF” downloads may be illegal copies,
            incomplete or unsafe.
          </li>
        </ul>

        <h2>Test yourself</h2>
        <p>
          Read the book first, then see how much you remember. We wrote {BOOK_QUESTIONS} questions
          on the whole story, and each answer tells you which chapter to go back to.
        </p>
        <div className="flex flex-wrap gap-3 [&_a]:!no-underline">
          <Link
            to="/practice/wounds-to-wings"
            className={buttonClass("cta", "text-base !text-cta-foreground")}
          >
            Start the quiz
          </Link>
          <Link to="/game-room" className={buttonClass("outline", "text-base !text-foreground")}>
            Play it in the {site.gamesLabel}
          </Link>
        </div>

        <h2>The {readingText.chapters.length} chapters</h2>
        <ol className="grid list-decimal gap-2 pl-7">
          {readingText.chapters.map((name) => (
            <li key={name}>{name}</li>
          ))}
        </ol>

        <h2>Reading it well</h2>
        <ul>
          <li>
            <strong>Read it once for the story.</strong> Do not stop to memorise. Enjoy it.
          </li>
          <li>
            <strong>Read it again slowly.</strong> After each chapter, close the book and say what
            happened in your own words.
          </li>
          <li>
            <strong>Keep a record.</strong> Write down people, places, important events and new
            words. You can print the sheet below.
          </li>
          <li>
            <strong>Ask why.</strong> Why did this person do that? How did it change them?
          </li>
          <li>
            <strong>Talk about it.</strong> Explaining a chapter to a friend helps you remember it.
          </li>
          <li>
            <strong>Go back before the exam.</strong> Use your record to find the parts you forgot.
          </li>
        </ul>
        <p>
          If reading is hard work, try short sessions of 10 to 15 minutes, or take turns reading
          aloud with someone. If a part of the story upsets you, take a break and talk to someone
          you trust.
        </p>
        <p>
          Summaries can help you revise, but they cannot replace the book. The{" "}
          <Link to="/study-tutor">AI study tutor</Link> has not read it, so do not rely on it for
          the story.
        </p>

        <h2>Your reading record</h2>
        <p>Print one sheet for every {ROWS} chapters, or copy the headings into a notebook.</p>
        <button
          type="button"
          className={buttonClass("cta", "justify-self-start text-base")}
          onClick={() => window.print()}
        >
          <Printer className="size-5" aria-hidden="true" />
          Print the reading record
        </button>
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
