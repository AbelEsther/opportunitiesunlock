import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { SelectField } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { removeSession, type StudyState } from "@/lib/study/store";
import { findBySlug, findSubject, subjects } from "@/lib/study/subjects";
import { cn } from "@/lib/utils";

/** Works for everyone, without an account. */
export function QuickQuizForm({ study }: { study: StudyState }) {
  const navigate = useNavigate();
  const own = study.setup?.subjects ?? [];
  const [slug, setSlug] = useState(
    () => findSubject(own[0] ?? "")?.slug ?? subjects[0]?.slug ?? "",
  );
  const [topics, setTopics] = useState<string[]>([]);
  const [count, setCount] = useState(10);
  const subject = findBySlug(slug);
  const session = study.sessions["quick"];
  const pill = (on: boolean) =>
    cn(
      "inline-flex min-h-11 cursor-pointer items-center rounded-full border-2 px-4 py-1 font-semibold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
      on ? "border-primary bg-primary text-primary-foreground" : "border-input hover:bg-secondary",
    );
  return (
    <div>
      {session && !session.finished ? (
        <div className="mb-8 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl bg-tint px-5 py-4">
          <p className="text-lg font-semibold">
            You have a {session.items[0]?.subject} quiz to finish.
          </p>
          <Link to="/quizzes/quick" className={buttonClass("cta")}>
            Continue the quiz
          </Link>
        </div>
      ) : null}
      <form
        className="grid max-w-3xl gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          removeSession("quick");
          void navigate({
            to: "/quizzes/quick",
            search: { subject: slug, count, ...(topics.length ? { topics } : {}) },
          });
        }}
      >
        <div className="max-w-md">
          <SelectField
            label="Subject"
            value={slug}
            onChange={(event) => {
              setSlug(event.target.value);
              setTopics([]);
            }}
          >
            {subjects.map(({ name, slug }) => (
              <option key={slug} value={slug}>
                {name}
              </option>
            ))}
          </SelectField>
        </div>
        <fieldset>
          <legend className="font-semibold">Topics</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            <label className={pill(topics.length === 0)}>
              <input
                type="checkbox"
                className="sr-only"
                checked={topics.length === 0}
                onChange={() => setTopics([])}
              />
              All topics
            </label>
            {subject?.topics.map((topic) => (
              <label key={topic} className={pill(topics.includes(topic))}>
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={topics.includes(topic)}
                  onChange={(event) =>
                    setTopics(
                      event.target.checked
                        ? [...topics, topic]
                        : topics.filter((other) => other !== topic),
                    )
                  }
                />
                {topic}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="font-semibold">Number of questions</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {[10, 20, 30].map((value) => (
              <label key={value} className={pill(count === value)}>
                <input
                  type="radio"
                  name="count"
                  className="sr-only"
                  checked={count === value}
                  onChange={() => setCount(value)}
                />
                {value}
              </label>
            ))}
          </div>
        </fieldset>
        <button type="submit" className={buttonClass("cta", "justify-self-start px-8")}>
          Set up the quiz
        </button>
      </form>
    </div>
  );
}
