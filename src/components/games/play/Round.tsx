import { useEffect, useRef, useState } from "react";

import { buttonClass } from "@/components/site/buttons";
import type { Asked } from "@/lib/games/rules";
import { cn } from "@/lib/utils";

const tiles = ["orange", "teal", "violet", "pink"] as const;
const LETTERS = ["A", "B", "C", "D"];
const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

type Answers = (number | null)[];
const keyOf = (id: string) => `unlockjamb-round-${id}`;
function kept(id: string, count: number): Answers {
  try {
    const saved: unknown = JSON.parse(window.sessionStorage.getItem(keyOf(id)) ?? "[]");
    if (Array.isArray(saved) && saved.length === count) return saved as Answers;
  } catch {
    // Start with no answers.
  }
  return Array.from({ length: count }, () => null);
}
const keep = (id: string, answers: Answers | null) => {
  try {
    if (answers) window.sessionStorage.setItem(keyOf(id), JSON.stringify(answers));
    else window.sessionStorage.removeItem(keyOf(id));
  } catch {
    // They are still kept while the page is open.
  }
};

/**
 * One question at a time. In the 60-second game a tap answers and moves on. Elsewhere the player can
 * change their mind before pressing Next.
 */
export function Round({
  id,
  questions,
  seconds,
  endsAt,
  quick = false,
  lines = false,
  onDone,
}: {
  id: string;
  questions: Asked[];
  seconds: number;
  /** By this device’s clock, worked out from the seconds that the server said were left. */
  endsAt: number;
  quick?: boolean;
  /** Four lines of working in order, with one to find, not four answers. */
  lines?: boolean;
  /** False means that it did not arrive, and we try again. */
  onDone: (answers: Answers) => Promise<boolean>;
}) {
  const [answers, setAnswers] = useState(() => kept(id, questions.length));
  const [at, setAt] = useState(() => {
    const next = kept(id, questions.length).indexOf(null);
    return next < 0 ? questions.length : next;
  });
  const [left, setLeft] = useState(() => Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
  const [failed, setFailed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const over = left <= 0 || at >= questions.length;
  const latest = useRef(answers);
  latest.current = answers;
  const send = useRef(onDone);
  send.current = onDone;

  useEffect(() => {
    if (over) return;
    const timer = window.setInterval(
      () => setLeft(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))),
      250,
    );
    return () => window.clearInterval(timer);
  }, [over, endsAt]);

  useEffect(() => {
    if (!over) return;
    let stopped = false;
    let timer = 0;
    const go = async () => {
      const arrived = await send.current(latest.current).catch(() => false);
      if (stopped) return;
      if (arrived) return keep(id, null);
      setFailed(true);
      timer = window.setTimeout(() => void go(), 2500);
    };
    void go();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [over, id]);

  const choose = (place: number) => {
    const next = answers.map((old, index) => (index === at ? place : old));
    setAnswers(next);
    keep(id, next);
    if (quick) setAt(at + 1);
  };
  const forward = () => {
    setAt(at + 1);
    window.requestAnimationFrame(() => heading.current?.focus());
  };

  if (over)
    return (
      <div role="status" className="grid justify-items-center gap-3 py-16 text-center">
        <span aria-hidden="true" className="game-pulse text-7xl">
          ⏳
        </span>
        <p className="text-2xl font-bold">
          {left <= 0 ? "Time is up!" : "Done!"} Marking your answers…
        </p>
        {failed ? <p>Your connection is slow. We are still trying. Keep this page open.</p> : null}
      </div>
    );
  const question = questions[at]!;
  const picked = answers[at];
  return (
    <div>
      <div className="flex items-center gap-4">
        <div
          className="h-4 flex-1 overflow-hidden rounded-full bg-secondary"
          role="progressbar"
          aria-label="Time left"
          aria-valuemin={0}
          aria-valuemax={seconds}
          aria-valuenow={left}
        >
          <div
            className={cn(
              "h-full rounded-full transition-[width] duration-300 ease-linear",
              left <= 10 ? "bg-destructive" : "bg-cta",
            )}
            style={{ width: `${Math.min(100, (left / seconds) * 100)}%` }}
          />
        </div>
        <p
          className={cn(
            "font-display text-3xl font-extrabold tabular-nums",
            left <= 10 && "game-pulse text-destructive",
          )}
        >
          {clock(left)}
        </p>
      </div>
      <div key={at} className="game-pop mt-6" data-read-aloud>
        <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold outline-none">
          Question {at + 1}
          {quick ? "" : ` of ${questions.length}`}
        </h2>
        <p className="mt-2 whitespace-pre-line break-words text-2xl font-bold leading-snug">
          {question.prompt}
        </p>
        <div
          className={cn("mt-6 grid gap-3", !lines && "sm:grid-cols-2")}
          role="group"
          aria-label={lines ? "Lines" : "Answers"}
        >
          {question.options.map((option, place) => (
            <button
              key={place}
              type="button"
              aria-pressed={picked === place}
              data-colour={lines ? "blue" : tiles[place]}
              className={cn(
                "game-card flex min-h-18 items-center gap-3 rounded-2xl border-4 px-4 py-3 text-left text-lg font-semibold transition-transform active:scale-95",
                picked === place ? "border-foreground" : "border-transparent",
              )}
              onClick={() => choose(place)}
            >
              <span className="grid size-9 shrink-0 place-content-center rounded-full bg-white/70 font-bold">
                {lines ? place + 1 : LETTERS[place]}
              </span>
              <span className="min-w-0 break-words">{option}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        {quick ? (
          <button type="button" className={buttonClass("outline")} onClick={forward}>
            Skip
          </button>
        ) : (
          <button
            type="button"
            className={buttonClass("cta", "min-h-14 px-8 text-lg")}
            onClick={forward}
          >
            {at === questions.length - 1
              ? "Finish"
              : picked === null || picked === undefined
                ? "Skip"
                : "Next"}
          </button>
        )}
      </div>
    </div>
  );
}
