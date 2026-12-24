import { useSessionUser } from "@/lib/account/session";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { buttonClass } from "@/components/site/buttons";
import { removeSession } from "@/lib/study/store";

const steps = [
  {
    title: "Before the class",
    body: [
      "The class page shows the topic, the teacher and the time. You can send a question early, so the teacher is ready for it.",
      "For this lesson, a student has asked: “How do I add a long list of numbers without a calculator?”",
    ],
  },
  {
    title: "The teacher explains",
    body: [
      "Take 3, 7, 11, 15 and so on. Each number is 4 more than the one before, so this is an arithmetic progression. The first term, a, is 3 and the common difference, d, is 4.",
      "The sum of the first n terms is n ÷ 2 × (2a + (n − 1) × d).",
    ],
  },
  {
    title: "You work one together",
    body: [
      "Find the sum of the first 10 terms. Put in n = 10, a = 3 and d = 4.",
      "10 ÷ 2 × (2 × 3 + 9 × 4) = 5 × (6 + 36) = 5 × 42 = 210.",
    ],
  },
  {
    title: "Your turn",
    body: ["Find the sum of the first 6 terms of 2, 5, 8, 11 and so on."],
    options: ["57", "51", "60", "114"],
  },
] as const;

/** Not a real class: a short written lesson that shows new students what to expect. */
export function SampleLesson() {
  // Games need a login. Practice does not.
  const user = useSessionUser();
  const [step, setStep] = useState(-1);
  const [chosen, setChosen] = useState<string | null>(null);
  const now = steps[step];
  return (
    <div className="rounded-2xl bg-tint px-5 py-7 sm:px-8">
      <p className="inline-block rounded-full bg-foreground px-3 py-1 text-sm font-semibold text-background">
        Sample lesson
      </p>
      <h3 className="mt-3 text-2xl font-bold">Adding up an arithmetic progression</h3>
      <p className="mt-2 max-w-2xl">
        Mathematics. This is a written example, not a real class or a recording. It takes about
        three minutes.
      </p>
      {now ? (
        <div className="mt-6 max-w-2xl" aria-live="polite">
          <h4 className="text-xl font-bold">
            {step + 1} of {steps.length}: {now.title}
          </h4>
          {now.body.map((text) => (
            <p key={text} className="mt-3 text-lg">
              {text}
            </p>
          ))}
          {"options" in now ? (
            <>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:max-w-md">
                {now.options.map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={chosen === option}
                    className={buttonClass(chosen === option ? "cta" : "outline")}
                    onClick={() => setChosen(option)}
                  >
                    {option}
                  </button>
                ))}
              </div>
              {chosen ? (
                <p className="mt-4 text-lg font-semibold">
                  {chosen === "57" ? "Correct. " : "Not quite. The answer is 57. "}6 ÷ 2 × (2 × 2 +
                  5 × 3) = 3 × 19 = 57.
                </p>
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}
      <div className="mt-6 flex flex-wrap gap-3">
        {step > 0 ? (
          <button
            type="button"
            className={buttonClass("outline")}
            onClick={() => setStep(step - 1)}
          >
            Back
          </button>
        ) : null}
        {step < steps.length - 1 ? (
          <button type="button" className={buttonClass("cta")} onClick={() => setStep(step + 1)}>
            {step < 0 ? "Try the sample lesson" : "Next"}
          </button>
        ) : user ? (
          <Link
            to="/game-room/play"
            search={{ subject: "mathematics", topics: ["Sequences and series"], game: "topic" }}
            className={buttonClass("cta")}
            onClick={() => removeSession("quick")}
          >
            Practise this topic
          </Link>
        ) : (
          <Link
            to="/practice/$subject"
            params={{ subject: "mathematics" }}
            className={buttonClass("cta")}
          >
            Practise Mathematics
          </Link>
        )}
      </div>
    </div>
  );
}
