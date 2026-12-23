import { PASS_MARK } from "@/lib/study/session";

const HEIGHT = 11;

/** One column for each weekly quiz. The same scores are in the list of weeks below it. */
export function ScoreChart({ scores }: { scores: { week: number; value: number }[] }) {
  const words = scores.map(({ week, value }) => `week ${week}, ${value}%`).join("; ");
  return (
    <figure className="max-w-2xl">
      <div
        className="overflow-x-auto pb-1"
        tabIndex={0}
        role="img"
        aria-label={`Weekly quiz scores: ${words}`}
      >
        <div className="relative w-max min-w-full pt-2">
          <div
            className="flex items-end gap-3 border-b-2 border-foreground/40 pr-14"
            style={{ height: `${HEIGHT}rem` }}
          >
            {scores.map(({ week, value }) => (
              <div
                key={week}
                className="flex h-full w-12 shrink-0 flex-col justify-end text-center"
              >
                <span className="relative z-10 mx-auto bg-background px-0.5 font-display font-bold">
                  {value}%
                </span>
                <span
                  className="mx-auto mt-1 w-7 rounded-t bg-primary"
                  style={{ height: `${Math.max(value, 1) * 0.82}%` }}
                />
              </div>
            ))}
          </div>
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-foreground/50"
            style={{ top: `${0.5 + HEIGHT * (1 - PASS_MARK * 0.0082)}rem` }}
          >
            <span className="absolute bottom-0.5 right-0 text-sm font-medium">{PASS_MARK}%</span>
          </div>
          <div className="flex gap-3 pr-14 pt-2 text-center text-sm font-medium">
            {scores.map(({ week }) => (
              <span key={week} className="w-12 shrink-0">
                Wk {week}
              </span>
            ))}
          </div>
        </div>
      </div>
      <figcaption className="mt-2 text-muted-foreground">
        Below the {PASS_MARK}% line, a topic goes into the next week’s plan again.
      </figcaption>
    </figure>
  );
}
