import { createFileRoute, Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { useRef, useState } from "react";

import { matches, SearchBox } from "@/components/admin/SearchBox";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { ExplanationView } from "@/components/tutor/ExplanationView";
import { site } from "@/lib/site";
import { deleteNote, useStudy } from "@/lib/study/store";

const title = `My Notes | ${site.name}`;
const description =
  "Explanations you saved from the AI study tutor, ready to read without internet.";

export const Route = createFileRoute("/my-notes")({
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
  component: MyNotes,
});

/** Every word in an explanation, however it is laid out. */
const wordsIn = (part: unknown): string[] =>
  typeof part === "string"
    ? [part]
    : part && typeof part === "object"
      ? Object.values(part).flatMap(wordsIn)
      : [];

function MyNotes() {
  const study = useStudy();
  const [search, setSearch] = useState("");
  const results = useRef<HTMLUListElement>(null);
  const found = (study?.notes ?? []).filter(({ topic, subject, explanation }) =>
    matches(search.trim(), [topic, subject, ...wordsIn(explanation)]),
  );
  return (
    <StudyPage
      title="My Notes"
      intro="Explanations you saved from the tutor. They are on this device, so you can read them without internet."
    >
      {!study ? (
        <Loading />
      ) : study.notes.length === 0 ? (
        <div>
          <p className="text-lg">You have not saved anything yet.</p>
          <Link to="/study-tutor" className={buttonClass("cta", "mt-6")}>
            Open the {site.tutorLabel}
          </Link>
        </div>
      ) : (
        <>
          <form
            role="search"
            className="mb-8 flex max-w-xl flex-wrap items-end gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              // The list has changed already. This closes the keyboard on a phone, so that they can see it.
              if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
              results.current?.scrollIntoView({ block: "nearest" });
            }}
          >
            <div className="min-w-0 flex-1 basis-56">
              <SearchBox
                label="Search your notes"
                placeholder="Topic, subject or any word"
                value={search}
                onChange={setSearch}
              />
            </div>
            <button type="submit" className={buttonClass("cta", "min-h-12")}>
              Search
            </button>
          </form>
          <p role="status" className="mb-4 font-semibold empty:hidden">
            {search.trim()
              ? found.length
                ? `${found.length} of ${study.notes.length} ${study.notes.length === 1 ? "note" : "notes"}`
                : "No notes found. Try another word."
              : ""}
          </p>
          <ul ref={results} className="divide-y border-y empty:hidden">
            {found.map((note) => (
              <li key={note.id}>
                <details className="group">
                  <summary className="cursor-pointer py-5">
                    <span className="font-display text-xl font-bold">{note.topic}</span>
                    <span className="block pl-4 text-muted-foreground">
                      {note.subject}, saved {format(parseISO(note.date), "d MMMM yyyy")}
                    </span>
                  </summary>
                  <div className="pb-8 pt-2">
                    <ExplanationView explanation={note.explanation} />
                    <button
                      type="button"
                      className={buttonClass("outline", "mt-8")}
                      onClick={() => deleteNote(note.id)}
                    >
                      Delete this note
                    </button>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </>
      )}
    </StudyPage>
  );
}
