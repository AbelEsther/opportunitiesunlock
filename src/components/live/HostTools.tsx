import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { buttonClass } from "@/components/site/buttons";

import { CreateQuiz } from "./CreateQuiz";
import { ScheduleClass, type ClassSearch } from "./ScheduleClass";

function Saved({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  // The form is long, so without this the person is left looking at the space below it.
  useEffect(() => {
    box.current?.scrollIntoView({ block: "center" });
  }, []);
  return (
    <div ref={box} role="status" className="mt-6 max-w-2xl rounded-2xl bg-tint px-5 py-6 sm:px-8">
      <p className="font-display text-2xl font-bold">{title}</p>
      <p className="mt-2 text-lg">{text}</p>
      <div className="mt-5 flex flex-wrap gap-3">{children}</div>
    </div>
  );
}

/** Schedules a class without leaving the dashboard. */
export function ScheduleClassHere({ search }: { search?: ClassSearch | undefined }) {
  const [id, setId] = useState<string>();
  return (
    <section>
      <h2 className="mb-6 text-3xl font-bold">Schedule a class</h2>
      {id ? (
        <Saved title="Your class is saved." text="Invited students can see it when they log in.">
          <Link to="/live-quizzes/host" search={{ for: id }} className={buttonClass("cta")}>
            Create a live quiz for it
          </Link>
          <button type="button" className={buttonClass("outline")} onClick={() => setId(undefined)}>
            Schedule another class
          </button>
          <Link to="/live-classes/$id" params={{ id }} className={buttonClass("outline")}>
            Open the class
          </Link>
        </Saved>
      ) : (
        <ScheduleClass search={search} onSaved={setId} />
      )}
    </section>
  );
}

/** Creates a quiz without leaving the dashboard. A new quiz is a draft until it is published. */
export function CreateQuizHere() {
  const [id, setId] = useState<string>();
  return (
    <section>
      <h2 className="mb-6 text-3xl font-bold">Create a live quiz</h2>
      {id ? (
        <Saved
          title="Your quiz is saved as a draft."
          text="Students cannot see it yet. Open it to check the questions and publish it."
        >
          <Link to="/live-quizzes/$id" params={{ id }} className={buttonClass("cta")}>
            Check and publish
          </Link>
          <button type="button" className={buttonClass("outline")} onClick={() => setId(undefined)}>
            Create another quiz
          </button>
        </Saved>
      ) : (
        <CreateQuiz onSaved={setId} />
      )}
    </section>
  );
}
