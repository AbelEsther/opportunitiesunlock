import { Link } from "@tanstack/react-router";
import { CalendarPlus } from "lucide-react";
import { useState, type FormEvent } from "react";

import { FormError } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { call, useAction } from "@/lib/live/api";
import { calendarFile, classPhase, useNow, watClock } from "@/lib/live/time";
import type { LiveClass, LiveQuiz, Understood } from "@/lib/live/types";
import { findSubject } from "@/lib/study/subjects";
import { cn } from "@/lib/utils";

import { AddToPlan } from "./AddToPlan";
import { ReportConcern, Section, TextArea } from "./parts";

function saveToCalendar(item: LiveClass) {
  const file = new Blob([calendarFile(item, window.location.href)], { type: "text/calendar" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "live-class.ics";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

/** What an invited student sees on a class page. */
export function ClassStudent({ item, quizzes }: { item: LiveClass; quizzes: readonly LiveQuiz[] }) {
  const phase = classPhase(item, useNow());
  if (item.cancelled) return <ReportConcern about={{ class_id: item.id }} />;
  const quiz = quizzes.find(({ id }) => id === item.quiz_id);
  const slug = findSubject(item.subject)?.slug;
  return (
    <>
      {phase === "over" ? null : <Join item={item} phase={phase} />}
      {phase === "later" || phase === "open" ? <Ask id={item.id} /> : null}
      {phase === "over" ? (
        <Section id="after" title="After the class">
          <p className="text-lg">
            {item.attended ? "You attended this class." : "You missed this class."}
          </p>
          {item.summary ? (
            <p className="mt-4 max-w-3xl whitespace-pre-line break-words text-lg">{item.summary}</p>
          ) : null}
          {item.replay_url ? (
            <a
              href={item.replay_url}
              target="_blank"
              rel="noreferrer"
              className={buttonClass("cta", "mt-5")}
            >
              Watch the replay
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          ) : (
            <p className="mt-3 text-muted-foreground">No replay has been added.</p>
          )}
        </Section>
      ) : null}
      {phase === "live" || phase === "over" ? <Rate item={item} /> : null}
      {item.notes_url || quiz || (item.practice_after && slug) ? (
        <Section id="study" title="Notes and practice">
          <div className="flex flex-wrap gap-3">
            {item.notes_url ? (
              <a
                href={item.notes_url}
                target="_blank"
                rel="noreferrer"
                className={buttonClass("outline")}
              >
                Open the notes
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            ) : null}
            {item.practice_after && slug ? (
              <Link
                to="/practice/$subject"
                params={{ subject: slug }}
                className={buttonClass("outline")}
              >
                Practise {item.subject}
              </Link>
            ) : null}
            {quiz ? (
              <Link
                to="/live-quizzes/$id"
                params={{ id: quiz.id }}
                className={buttonClass("outline")}
              >
                Go to the quiz: {quiz.title}
              </Link>
            ) : null}
          </div>
        </Section>
      ) : null}
      <ReportConcern about={{ class_id: item.id }} />
    </>
  );
}

function Join({ item, phase }: { item: LiveClass; phase: "later" | "open" | "live" }) {
  const { run, busy, error } = useAction();
  const [address, setAddress] = useState("");
  const join = async () => {
    // Opened first, because phones block a new tab that appears after a wait.
    const tab = window.open("", "_blank");
    const link = await run(() => call<string>("join_class", { p_id: item.id }));
    if (!link) return tab?.close();
    setAddress(link.value);
    if (tab) {
      tab.opener = null;
      tab.location.href = link.value;
    }
  };
  return (
    <section aria-label="Join" className="max-w-3xl rounded-2xl bg-tint px-5 py-6 sm:px-8">
      {item.recorded ? (
        <p className="mb-4 rounded-xl border-2 border-foreground bg-background px-4 py-3 text-lg font-semibold">
          This class will be recorded. Keep your camera off if you do not want to be seen.
        </p>
      ) : null}
      {phase === "later" ? (
        <>
          <p className="text-lg">
            The <strong>Join class</strong> button appears here at{" "}
            {watClock(new Date(item.starts_at).getTime() - 600_000)}, ten minutes before the class.
            {item.has_link === false ? " Your teacher has still to add the link." : ""}
          </p>
          <button
            type="button"
            className={buttonClass("outline", "mt-4")}
            onClick={() => saveToCalendar(item)}
          >
            <CalendarPlus className="size-5" aria-hidden="true" />
            Add to my phone’s calendar
          </button>
          <p className="mt-3 text-muted-foreground">
            Your phone can then remind you one day before and 15 minutes before. We do not send
            emails or texts.
          </p>
        </>
      ) : item.has_link === false ? (
        <p className="text-lg font-semibold">
          Your teacher has not added the link yet. This page checks again by itself, so stay here or
          come back in a few minutes.
        </p>
      ) : (
        <>
          <button
            type="button"
            className={buttonClass("cta", "min-h-14 px-8 text-lg")}
            disabled={busy}
            onClick={() => void join()}
          >
            {busy ? "Opening…" : "Join class"}
          </button>
          <p className="mt-3">
            To save data, keep your camera off. If your connection is weak, use sound only. Your
            camera is your choice.
          </p>
          {address ? (
            <p className="mt-3 break-words">
              Did it not open?{" "}
              <a
                href={address}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-primary underline underline-offset-4"
              >
                Open the meeting
              </a>
              . Do not share this link.
            </p>
          ) : null}
        </>
      )}
      <FormError>{error}</FormError>
    </section>
  );
}

function Ask({ id }: { id: string }) {
  const { run, busy, error } = useAction();
  const [sent, setSent] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const p_text = String(new FormData(form).get("text"));
    if (await run(() => call("ask_class", { p_id: id, p_text }))) {
      form.reset();
      setSent(true);
    }
  };
  return (
    <Section id="ask" title="Ask a question before the class">
      <form className="grid max-w-2xl gap-4" onSubmit={(event) => void submit(event)}>
        <TextArea
          name="text"
          label="Your question"
          hint="The teacher sees it with your name. Other students do not."
          required
          minLength={5}
          maxLength={500}
          onChange={() => setSent(false)}
        />
        <FormError>{error}</FormError>
        {sent ? (
          <p role="status" className="font-semibold">
            The teacher can now see your question.
          </p>
        ) : null}
        <button
          type="submit"
          className={buttonClass("outline", "justify-self-start")}
          disabled={busy}
        >
          Send the question
        </button>
      </form>
    </Section>
  );
}

const answers: [Understood, string][] = [
  ["yes", "Yes"],
  ["partly", "Partly"],
  ["no", "No"],
];

function Rate({ item }: { item: LiveClass }) {
  const { run, busy, error } = useAction();
  const [stars, setStars] = useState(item.stars ?? 0);
  const [understood, setUnderstood] = useState<Understood | null>(item.understood);
  const choice = (on: boolean) =>
    cn(
      "inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-full border-2 px-4 font-semibold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
      on ? "border-primary bg-primary text-primary-foreground" : "border-input hover:bg-secondary",
    );
  return (
    <Section id="rate" title="How was it?">
      <div className="grid max-w-2xl gap-6">
        <fieldset>
          <legend className="font-semibold">Did you understand the topic?</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {answers.map(([value, label]) => (
              <label key={value} className={choice(understood === value)}>
                <input
                  type="radio"
                  name="understood"
                  className="sr-only"
                  checked={understood === value}
                  onChange={() => setUnderstood(value)}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="font-semibold">Rate the class from 1 (poor) to 5 (very good)</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5].map((value) => (
              <label key={value} className={choice(stars === value)}>
                <input
                  type="radio"
                  name="stars"
                  className="sr-only"
                  checked={stars === value}
                  onChange={() => setStars(value)}
                />
                {value}
              </label>
            ))}
          </div>
        </fieldset>
        <FormError>{error}</FormError>
        <button
          type="button"
          className={buttonClass("cta", "justify-self-start disabled:opacity-50")}
          disabled={busy || !stars || !understood}
          onClick={() =>
            void run(() =>
              call("rate_class", { p_id: item.id, p_stars: stars, p_understood: understood }),
            )
          }
        >
          {item.stars ? "Change my answer" : "Send"}
        </button>
        {item.stars && item.understood ? (
          <p role="status" className="font-semibold">
            Thank you. The teacher can see your answer.
          </p>
        ) : null}
        {item.understood === "partly" || item.understood === "no" ? (
          <AddToPlan topics={[{ subject: item.subject, topic: item.topic }]} />
        ) : null}
      </div>
    </Section>
  );
}
