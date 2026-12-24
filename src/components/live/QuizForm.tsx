import { useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Field, FormError, SelectField } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { useBank } from "@/components/study/use-bank";
import { call, useAction } from "@/lib/live/api";
import { fromBox, toBox } from "@/lib/live/time";
import type { Audience, HostQuiz, People, QuizQuestion } from "@/lib/live/types";
import { startQuickQuiz } from "@/lib/study/session";
import { findSubject, subjects } from "@/lib/study/subjects";
import type { Question } from "@/lib/study/types";

import { Invites } from "./Invites";
import { QuestionList } from "./QuestionList";
import { TextArea, Tick } from "./parts";

const WEEK = 7 * 24 * 60 * 60 * 1000;
const MOST = 60;

const fromBank = ({ topic, prompt, passage, options, why }: Question): QuizQuestion => ({
  topic,
  prompt,
  passage: passage ?? null,
  options: [...options],
  correct: 0,
  why: why ?? "",
});

/** Picks questions at random, spread over the topics, leaving out any already in the quiz. */
function pick(
  bank: Question[],
  subject: string,
  topics: readonly string[],
  count: number,
  avoid: readonly QuizQuestion[],
) {
  const used = new Set(avoid.map(({ prompt }) => prompt));
  const free = bank.filter(({ prompt }) => !used.has(prompt));
  const { items } = startQuickQuiz({ [subject]: free }, subject, topics, count, 1, {});
  return items.flatMap(({ id }) => {
    const found = free.find((question) => question.id === id);
    return found ? [fromBank(found)] : [];
  });
}

export function QuizForm({
  admin,
  school,
  people,
  old,
  mode,
  onSaved,
}: {
  admin: boolean;
  /** The name of the school or organisation it is for. */
  school?: string;
  people: People;
  old: HostQuiz | null;
  mode: "new" | "edit" | "copy" | "week";
  onSaved?: ((id: string) => void) | undefined;
}) {
  const navigate = useNavigate();
  const { run, busy, error, setError } = useAction();
  const [subject, setSubject] = useState(old?.subject ?? "");
  // The next week's quiz starts empty, and the host adds fresh questions on the same topics.
  const [questions, setQuestions] = useState<QuizQuestion[]>(
    mode === "week" ? [] : (old?.questions ?? []),
  );
  const [audience, setAudience] = useState<Audience>(old?.audience ?? (admin ? "all" : "mentees"));
  const [students, setStudents] = useState<string[]>(old?.students ?? []);
  const locked = mode === "edit" && old?.locked === true;
  const move = mode === "week" ? WEEK : 0;
  const when = (iso: string | undefined) =>
    iso && mode !== "copy" ? toBox(new Date(iso).getTime() + move) : undefined;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (questions.length === 0) return setError("Add at least one question.");
    const form = new FormData(event.currentTarget);
    const get = (name: string) => String(form.get(name) ?? "").trim();
    const saved = await run(() =>
      call<string>("save_quiz", {
        p_id: mode === "edit" ? old?.id : null,
        p: {
          title: get("title"),
          subject,
          minutes: Number(get("minutes")),
          opens_at: fromBox(get("opens")),
          closes_at: fromBox(get("closes")),
          audience,
          students,
          leaderboard: form.has("leaderboard"),
          questions,
        },
      }),
    );
    if (!saved) return;
    if (onSaved) onSaved(saved.value);
    else void navigate({ to: "/live-quizzes/$id", params: { id: saved.value } });
  };

  return (
    <div className="grid gap-12">
      {locked ? (
        <p className="max-w-2xl rounded-2xl border-2 border-foreground px-5 py-4 text-lg">
          A student has started, so the questions, subject, length and invited students can no
          longer change. You can still change the title, close it later, or turn the leaderboard on
          or off.
        </p>
      ) : null}
      <form
        id="quiz-form"
        className="grid max-w-2xl gap-7"
        onSubmit={(event) => void submit(event)}
      >
        <Field
          name="title"
          label="Title"
          required
          minLength={3}
          maxLength={120}
          defaultValue={old?.title}
        />
        <SelectField
          label="Subject"
          disabled={locked}
          required
          value={subject}
          onChange={(event) => {
            setSubject(event.target.value);
            setQuestions([]);
          }}
        >
          <option value="">Choose a subject</option>
          {subjects.map(({ name }) => (
            <option key={name}>{name}</option>
          ))}
        </SelectField>
        <div className="grid gap-7 sm:grid-cols-2">
          <Field
            name="opens"
            type="datetime-local"
            label="Opens"
            hint="Nigerian time (WAT)"
            required
            readOnly={locked}
            defaultValue={when(old?.opens_at)}
          />
          <Field
            name="closes"
            type="datetime-local"
            label="Closes"
            hint="Results appear at this time"
            required
            defaultValue={when(old?.closes_at)}
          />
        </div>
        <Field
          name="minutes"
          type="number"
          label="Time for each student, in minutes"
          hint="It starts when they do. You can add time for everyone while the quiz is open."
          required
          readOnly={locked}
          min={1}
          max={180}
          defaultValue={old?.minutes ?? 15}
        />
        {locked ? null : (
          <Invites
            admin={admin}
            people={people}
            {...(school ? { everyone: "All students in your group" } : {})}
            subject={subject}
            audience={audience}
            students={students}
            onChange={(next, chosen) => {
              setAudience(next);
              setStudents(chosen);
            }}
          />
        )}
        <Tick
          name="leaderboard"
          label="Show a leaderboard when it closes"
          hint="Only the top 10, with nicknames. Students can choose to stay off it."
          defaultChecked={old?.leaderboard}
        />
      </form>

      {locked ? null : (
        <Questions
          key={subject}
          subject={subject}
          questions={questions}
          onChange={setQuestions}
          startTopics={
            mode === "week" ? [...new Set(old?.questions.map(({ topic }) => topic))] : []
          }
          startCount={mode === "week" ? (old?.questions.length ?? 20) : 20}
        />
      )}

      <div>
        <FormError>{error}</FormError>
        <button
          type="submit"
          form="quiz-form"
          className={buttonClass("cta", "mt-2 min-h-14 px-7 text-lg")}
          disabled={busy}
        >
          {busy
            ? "Saving…"
            : mode === "edit" && old?.status === "published"
              ? "Save and tell students"
              : mode === "edit"
                ? "Save"
                : "Save as a draft"}
        </button>
        {mode === "edit" ? null : (
          <p className="mt-3 text-muted-foreground">
            Next, you can preview it and publish it. Students see nothing until then.
          </p>
        )}
      </div>
    </div>
  );
}

function Questions({
  subject,
  questions,
  onChange,
  startTopics,
  startCount,
}: {
  subject: string;
  questions: QuizQuestion[];
  onChange: (questions: QuizQuestion[]) => void;
  startTopics: string[];
  startCount: number;
}) {
  const all = findSubject(subject)?.topics ?? [];
  const [topics, setTopics] = useState(startTopics.filter((topic) => all.includes(topic)));
  const [count, setCount] = useState(startCount);
  const [search, setSearch] = useState("");
  const [note, setNote] = useState("");
  const { bank, failed, retry } = useBank(subject ? [subject] : []);
  if (!subject) return <p className="text-lg">Choose a subject to add questions.</p>;
  if (failed) {
    return (
      <button type="button" className={buttonClass("cta")} onClick={retry}>
        The questions did not load. Try again
      </button>
    );
  }
  if (!bank) return <Loading>Loading questions</Loading>;
  const own = bank[subject] ?? [];
  const room = MOST - questions.length;
  const words = search.trim().toLowerCase();
  const found =
    words.length > 2
      ? own
          .filter(
            ({ prompt }) =>
              prompt.toLowerCase().includes(words) && !questions.some((q) => q.prompt === prompt),
          )
          .slice(0, 8)
      : [];

  const add = () => {
    const wanted = Math.min(count, room);
    const extra = pick(own, subject, topics.length ? topics : all, wanted, questions);
    onChange([...questions, ...extra]);
    setNote(
      extra.length < wanted
        ? `We only have ${extra.length} more questions on these topics, so we added those.`
        : `Added ${extra.length} questions.`,
    );
  };

  return (
    <section aria-labelledby="questions">
      <h2 id="questions" className="text-3xl font-bold">
        Questions ({questions.length})
      </h2>
      <p className="mt-2 max-w-2xl text-lg">
        Add up to {MOST}. Check every answer before you publish.
      </p>
      <div className="mt-6 grid max-w-3xl gap-6 rounded-2xl bg-tint px-5 py-6">
        <fieldset>
          <legend className="text-xl font-bold">Add at random by topic</legend>
          <div className="mt-3 grid gap-1 sm:grid-cols-2">
            {all.map((topic) => (
              <Tick
                key={topic}
                label={topic}
                checked={topics.includes(topic)}
                onChange={(event) =>
                  setTopics(
                    event.target.checked
                      ? [...topics, topic]
                      : topics.filter((other) => other !== topic),
                  )
                }
              />
            ))}
          </div>
          <p className="mt-1 text-muted-foreground">Leave them all empty to use every topic.</p>
        </fieldset>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-40">
            <Field
              label="How many?"
              type="number"
              min={1}
              max={MOST}
              value={count || ""}
              onChange={(event) => setCount(Number(event.target.value))}
            />
          </div>
          <button
            type="button"
            className={buttonClass("cta")}
            disabled={room <= 0 || count < 1}
            onClick={add}
          >
            Add questions
          </button>
        </div>
        <p role="status" className="font-semibold empty:hidden">
          {note}
        </p>
        <Field
          label="Or find a question"
          hint="Type a word from it"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        {words.length > 2 ? (
          found.length ? (
            <ul className="divide-y border-y">
              {found.map((question) => (
                <li key={question.id} className="flex items-center justify-between gap-4 py-3">
                  <span className="min-w-0 break-words">{question.prompt}</span>
                  <button
                    type="button"
                    className={buttonClass("outline", "min-h-11 shrink-0 bg-background px-4")}
                    aria-label={`Add: ${question.prompt}`}
                    disabled={room <= 0}
                    onClick={() => onChange([...questions, fromBank(question)])}
                  >
                    Add
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p>No question matches.</p>
          )
        ) : null}
        <OwnQuestion
          topics={all}
          disabled={room <= 0}
          onAdd={(question) => onChange([...questions, question])}
        />
      </div>
      <div className="mt-8">
        <QuestionList
          questions={questions}
          actions={(index) => (
            <div className="mt-2 flex flex-wrap gap-x-5">
              <button
                type="button"
                className="min-h-11 font-semibold text-primary underline underline-offset-4"
                aria-label={`Swap question ${index + 1} for another on the same topic`}
                onClick={() => {
                  const topic = questions[index]?.topic ?? "";
                  const [next] = pick(own, subject, [topic], 1, questions);
                  if (next) onChange(questions.map((q, place) => (place === index ? next : q)));
                  else setNote(`We have no more questions on ${topic}.`);
                }}
              >
                Swap
              </button>
              <button
                type="button"
                className="min-h-11 font-semibold text-primary underline underline-offset-4"
                aria-label={`Remove question ${index + 1}`}
                onClick={() => onChange(questions.filter((_, place) => place !== index))}
              >
                Remove
              </button>
            </div>
          )}
        />
      </div>
    </section>
  );
}

function OwnQuestion({
  topics,
  disabled,
  onAdd,
}: {
  topics: readonly string[];
  disabled: boolean;
  onAdd: (question: QuizQuestion) => void;
}) {
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState("");
  if (!open) {
    return (
      <button
        type="button"
        className={buttonClass("outline", "justify-self-start bg-background")}
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        Write my own question
      </button>
    );
  }
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const get = (name: string) => String(form.get(name) ?? "").trim();
    const options = ["correct", "b", "c", "d"].map(get);
    if (new Set(options).size < 4) return setProblem("The four options must all be different.");
    onAdd({
      topic: get("topic"),
      prompt: get("prompt"),
      passage: null,
      options,
      correct: 0,
      why: get("why"),
    });
    setProblem("");
    setOpen(false);
  };
  return (
    <form className="grid gap-4" onSubmit={submit}>
      <h3 className="text-xl font-bold">Write my own question</h3>
      <SelectField label="Topic" name="topic" required>
        {topics.map((topic) => (
          <option key={topic}>{topic}</option>
        ))}
      </SelectField>
      <TextArea label="Question" name="prompt" required minLength={3} maxLength={2000} />
      <Field label="Correct answer" name="correct" required maxLength={500} />
      {["b", "c", "d"].map((name, index) => (
        <Field
          key={name}
          label={`Wrong answer ${index + 1}`}
          name={name}
          required
          maxLength={500}
        />
      ))}
      <TextArea
        label="Short explanation"
        hint="Why is the correct answer right?"
        name="why"
        required
        maxLength={1000}
      />
      <FormError>{problem}</FormError>
      <div className="flex flex-wrap gap-3">
        <button type="submit" className={buttonClass("cta")}>
          Add this question
        </button>
        <button type="button" className={buttonClass("outline")} onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
      <p className="text-muted-foreground">We mix the order of the options for each student.</p>
    </form>
  );
}
