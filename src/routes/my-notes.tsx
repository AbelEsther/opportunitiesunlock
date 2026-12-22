import { createFileRoute, Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";

import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { ExplanationView } from "@/components/tutor/ExplanationView";
import { site } from "@/lib/site";
import { deleteNote, useStudy } from "@/lib/study/store";

const title = "My Notes | Opportunities Unlock JAMB Mentorship";
const description = "Explanations you saved from the Study Tutor, ready to read without internet.";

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

function MyNotes() {
  const study = useStudy();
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
        <ul className="divide-y border-y">
          {study.notes.map((note) => (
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
      )}
    </StudyPage>
  );
}
