import { Check, X } from "lucide-react";

import type { Marked, Outcome } from "@/lib/games/rules";
import { addResult } from "@/lib/study/store";
import { cn } from "@/lib/utils";

/** Every question with its answer. Mistakes come first, because they are what is worth reading. */
export function Explained({
  marked,
  lines = false,
  title,
}: {
  marked: Marked[];
  /** The answer is the wrong line, from Spot the Mistake. */
  lines?: boolean;
  title?: string;
}) {
  if (!marked.length) return null;
  const rows = [...marked].sort(
    (a, b) => Number(a.chosen === a.right) - Number(b.chosen === b.right),
  );
  const wrong = rows.filter(({ chosen, right }) => chosen !== right).length;
  return (
    <section aria-labelledby="learn">
      <h2 id="learn" className="text-3xl font-extrabold">
        {title ?? (wrong ? "Learn from your mistakes" : "All correct!")}
      </h2>
      <ol className="mt-4 grid gap-4">
        {rows.map((row, index) => {
          const correct = row.chosen === row.right;
          return (
            <li key={index} className="rounded-2xl border bg-card p-5" data-read-aloud>
              <p className="flex items-start gap-3 text-lg font-semibold">
                <span
                  className={cn(
                    "mt-0.5 grid size-7 shrink-0 place-content-center rounded-full",
                    correct
                      ? "bg-primary text-primary-foreground"
                      : "bg-destructive text-destructive-foreground",
                  )}
                >
                  {correct ? (
                    <Check className="size-5" aria-label="Correct" />
                  ) : (
                    <X className="size-5" aria-label="Wrong" />
                  )}
                </span>
                <span className="min-w-0 whitespace-pre-line break-words">{row.prompt}</span>
              </p>
              <div className="mt-3 grid gap-1 pl-10">
                {correct ? null : (
                  <p className="break-words">
                    You chose: {row.chosen === null ? "nothing" : <s>{row.options[row.chosen]}</s>}
                  </p>
                )}
                <p className="break-words">
                  {lines ? "The mistake" : "Answer"}: <strong>{row.options[row.right]}</strong>
                </p>
                {row.why ? <p className="break-words">{row.why}</p> : null}
                <p className="text-sm text-muted-foreground">Topic: {row.topic}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Goes into My progress as a game, so that Rematch can bring weak topics back. Too few answers say nothing. */
export function rememberTopics(subject: string, { marked }: Pick<Outcome, "marked">) {
  if (marked.length < 5) return;
  const topics = new Map<
    string,
    { subject: string; topic: string; right: number; total: number }
  >();
  for (const { topic, chosen, right } of marked) {
    const score = topics.get(topic) ?? { subject, topic, right: 0, total: 0 };
    topics.set(topic, {
      ...score,
      right: score.right + Number(chosen === right),
      total: score.total + 1,
    });
  }
  addResult({
    kind: "quick",
    week: null,
    subjects: [subject],
    date: new Date().toISOString(),
    right: marked.filter(({ chosen, right }) => chosen === right).length,
    total: marked.length,
    topics: [...topics.values()],
  });
}
