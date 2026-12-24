import { Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { buttonClass } from "@/components/site/buttons";
import { addResult, changeLesson, saveNote, setLesson, useStudy } from "@/lib/study/store";
import { pickSections } from "@/lib/tutor/files";
import type { Lesson } from "@/lib/tutor/lesson";
import { askFollowUp, makeQuiz } from "@/lib/tutor/tutor.functions";
import { cn } from "@/lib/utils";

import { ExplanationView, Source } from "./ExplanationView";
import { PictureView } from "./PictureView";
import { attempt, TroubleNote, type Trouble } from "./problems";

const QUICK = ["Explain it more simply", "Give me another example", "Show me a diagram"] as const;

/** The parts of a lesson every request needs, with the material that fits the question. */
const requestFor = (lesson: Lesson, query: string) => ({
  subject: lesson.subject,
  topic: lesson.topic,
  style: lesson.style,
  example: lesson.example,
  summary: lesson.explanation.summary,
  material: lesson.material
    ? pickSections(lesson.material.sections, `${lesson.topic} ${query}`)
    : null,
});

export function LessonView({ lesson }: { lesson: Lesson }) {
  const saved = useStudy()?.notes.some((note) => note.id === lesson.id) ?? false;
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-6">
        <div className="min-w-0">
          <p className="font-medium text-muted-foreground">
            {lesson.subject}, {lesson.style.toLowerCase()}
          </p>
          <h2 className="mt-1 break-words text-3xl font-bold md:text-4xl">{lesson.topic}</h2>
        </div>
        <button type="button" className={buttonClass("outline")} onClick={() => setLesson(null)}>
          Start another topic
        </button>
      </div>

      <div className="mt-8">
        <ExplanationView explanation={lesson.explanation} />
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className={buttonClass(saved ? "ghost" : "outline", "disabled:opacity-100")}
          disabled={saved}
          onClick={() =>
            saveNote({
              id: lesson.id,
              subject: lesson.subject,
              topic: lesson.topic,
              date: new Date().toISOString(),
              explanation: lesson.explanation,
            })
          }
        >
          {saved ? "Saved to My Notes" : "Save to My Notes"}
        </button>
        {lesson.material ? (
          <button
            type="button"
            className={buttonClass("ghost")}
            onClick={() => changeLesson(lesson.id, (old) => ({ ...old, material: null }))}
          >
            Delete my material
          </button>
        ) : null}
      </div>

      <FollowUps lesson={lesson} />
      <LessonQuiz lesson={lesson} />
    </div>
  );
}

function FollowUps({ lesson }: { lesson: Lesson }) {
  const [question, setQuestion] = useState("");
  const [waiting, setWaiting] = useState("");
  const [trouble, setTrouble] = useState<Trouble | null>(null);

  const ask = async (text: string) => {
    const asked = text.trim();
    if (!asked || waiting) return;
    setTrouble(null);
    setWaiting(asked);
    const result = await attempt(() =>
      askFollowUp({
        data: {
          ...requestFor(lesson, asked),
          question: asked,
          turns: lesson.turns.slice(-4).map((turn) => ({
            question: turn.question,
            // The drawing itself is long, so the tutor is only reminded that it made one.
            answer: [
              turn.reply.answer.join("\n").slice(0, 5700),
              ...(turn.reply.picture && turn.reply.picture !== "failed"
                ? [`(You also drew: ${turn.reply.picture.title})`]
                : []),
            ].join("\n"),
          })),
        },
      }),
    );
    setWaiting("");
    if ("trouble" in result) return setTrouble(result.trouble);
    setQuestion("");
    changeLesson(lesson.id, (old) => ({
      ...old,
      turns: [...old.turns, { question: asked, reply: result.data }].slice(-20),
    }));
  };

  return (
    <section aria-labelledby="questions" className="mt-14 max-w-3xl">
      <h2 id="questions" className="text-3xl font-bold">
        Ask about this
      </h2>
      <ol className="mt-6 grid gap-8 text-lg empty:hidden">
        {lesson.turns.map((turn, index) => (
          <li key={index}>
            <p className="ml-auto w-fit max-w-[85%] break-words rounded-2xl bg-primary px-5 py-3 text-primary-foreground">
              <span className="sr-only">You asked: </span>
              {turn.question}
            </p>
            <div className="mt-4 grid gap-3 whitespace-pre-line">
              <PictureView picture={turn.reply.picture} />
              {turn.reply.answer.map((text) => (
                <p key={text}>{text}</p>
              ))}
              <Source from={turn.reply.from} refs={turn.reply.refs} />
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-6">
        <TroubleNote trouble={trouble} />
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        {QUICK.map((text) => (
          <button
            key={text}
            type="button"
            disabled={waiting !== ""}
            className={buttonClass("outline", "disabled:opacity-50")}
            onClick={() => void ask(text)}
          >
            {text}
          </button>
        ))}
      </div>
      <form
        className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void ask(question);
        }}
      >
        <label className="flex-1 font-semibold">
          Your question
          <textarea
            rows={2}
            maxLength={1000}
            className="mt-2 block w-full rounded-xl border-2 border-input bg-background px-4 py-3 font-normal"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
          />
        </label>
        <button
          type="submit"
          disabled={waiting !== "" || !question.trim()}
          className={buttonClass("cta", "disabled:opacity-50")}
        >
          Ask
        </button>
      </form>
      <p role="status" className="mt-3 text-muted-foreground">
        {waiting ? "The tutor is thinking…" : ""}
      </p>
    </section>
  );
}

function LessonQuiz({ lesson }: { lesson: Lesson }) {
  const [busy, setBusy] = useState(false);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const { quiz } = lesson;

  const start = async () => {
    setTrouble(null);
    setBusy(true);
    const result = await attempt(() => makeQuiz({ data: requestFor(lesson, "") }));
    setBusy(false);
    if ("trouble" in result) return setTrouble(result.trouble);
    changeLesson(lesson.id, (old) => ({
      ...old,
      quiz: {
        marked: false,
        answers: result.data.questions.map(() => null),
        questions: result.data.questions.map(({ question, correct, wrong, why }) => {
          const options = [...wrong];
          const place = Math.floor(Math.random() * 4);
          options.splice(place, 0, correct);
          return { question, options, correct: place, why };
        }),
      },
    }));
  };

  if (!quiz) {
    return (
      <section className="on-colour mt-14 rounded-2xl bg-deep px-6 py-8 text-deep-foreground sm:px-8">
        <h2 className="text-2xl font-bold md:text-3xl">Did it stick?</h2>
        <p className="mt-2 text-lg">Answer 5 new questions on this topic.</p>
        <button
          type="button"
          disabled={busy}
          className={buttonClass("cta", "mt-5 disabled:opacity-60")}
          onClick={() => void start()}
        >
          {busy ? "Writing your questions…" : "Quiz me"}
        </button>
        <div className="mt-4 empty:hidden">
          {trouble ? (
            <div className="rounded-2xl bg-background text-foreground">
              <TroubleNote trouble={trouble} />
            </div>
          ) : null}
        </div>
      </section>
    );
  }

  const left = quiz.answers.filter((answer) => answer === null).length;
  const right = quiz.questions.filter((item, i) => quiz.answers[i] === item.correct).length;
  const total = quiz.questions.length;
  const mark = () => {
    changeLesson(lesson.id, (old) =>
      old.quiz ? { ...old, quiz: { ...old.quiz, marked: true } } : old,
    );
    addResult({
      kind: "tutor",
      week: null,
      subjects: [lesson.subject],
      date: new Date().toISOString(),
      right,
      total,
      topics: [{ subject: lesson.subject, topic: lesson.topic, right, total }],
    });
  };

  return (
    <section aria-labelledby="quiz" className="mt-14 max-w-3xl">
      <h2 id="quiz" className="text-3xl font-bold">
        Quiz: {lesson.topic}
      </h2>
      <p role="status" className="mt-2 text-xl font-semibold">
        {quiz.marked ? `You got ${right} out of ${total}.` : ""}
      </p>
      <ol className="mt-6 divide-y border-y">
        {quiz.questions.map((item, index) => (
          <li key={item.question} className="py-6">
            <fieldset disabled={quiz.marked}>
              <legend className="text-lg font-medium">
                {index + 1}. {item.question}
              </legend>
              <div className="mt-4 grid gap-2">
                {item.options.map((option, place) => {
                  const chosen = quiz.answers[index] === place;
                  const correct = quiz.marked && place === item.correct;
                  return (
                    <label
                      key={option}
                      className={cn(
                        "flex min-h-12 items-center gap-3 rounded-xl border-2 px-4 py-2",
                        correct
                          ? "border-primary bg-primary text-primary-foreground"
                          : chosen
                            ? quiz.marked
                              ? "border-cta bg-cta text-cta-foreground"
                              : "border-primary bg-secondary"
                            : "border-border",
                        !quiz.marked && "cursor-pointer hover:bg-muted",
                      )}
                    >
                      <input
                        type="radio"
                        name={`${lesson.id}-${index}`}
                        className="size-5 shrink-0 accent-primary"
                        checked={chosen}
                        onChange={() =>
                          changeLesson(lesson.id, (old) =>
                            old.quiz
                              ? {
                                  ...old,
                                  quiz: {
                                    ...old.quiz,
                                    answers: old.quiz.answers.map((given, i) =>
                                      i === index ? place : given,
                                    ),
                                  },
                                }
                              : old,
                          )
                        }
                      />
                      <span className="min-w-0 flex-1">{option}</span>
                      {correct ? <strong>Correct</strong> : null}
                      {quiz.marked && chosen && !correct ? <strong>Your answer</strong> : null}
                    </label>
                  );
                })}
              </div>
            </fieldset>
            {quiz.marked ? <p className="mt-3 text-muted-foreground">{item.why}</p> : null}
          </li>
        ))}
      </ol>
      {quiz.marked ? (
        <div className="mt-6 grid gap-4">
          <TroubleNote trouble={trouble} />
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy}
              className={buttonClass("cta", "disabled:opacity-60")}
              onClick={() => void start()}
            >
              {busy ? "Writing your questions…" : "Try 5 more questions"}
            </button>
            <Link to="/practice" className={buttonClass("outline")}>
              See my progress
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <button
            type="button"
            disabled={left > 0}
            className={buttonClass("cta", "disabled:opacity-50")}
            onClick={mark}
          >
            Check my answers
          </button>
          {left > 0 ? <p className="text-muted-foreground">{left} left to answer</p> : null}
        </div>
      )}
    </section>
  );
}
