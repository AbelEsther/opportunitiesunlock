import type { ReactNode } from "react";

import { buttonClass } from "@/components/site/buttons";
import { ATTEMPTS } from "@/lib/games/rules";
import type { GameKind, Me } from "@/lib/games/data";

/** Why someone cannot play ranked now, or null if they can. */
export function whyNot(me: Me | undefined, game: GameKind): string | null {
  if (!me) return "Ranked games are not open for this account.";
  if (me.paused.includes(game)) return "Ranked games are paused for now. You can still practise.";
  if (!me.can_rank)
    return "Ranked games are for students, once an administrator has approved your account and we have any consent you need.";
  if (game === "teaser") return null;
  if (game === "quest" && me.left.quest === 0)
    return `You have played your ${ATTEMPTS} rounds for your team this week. More on Monday.`;
  if (game !== "competition" && me.left[game] === 0)
    return `You have used your ${ATTEMPTS} ranked games for today. More tomorrow, from midnight Nigerian time.`;
  return null;
}

/** The two choices that every game has. */
export function Mode({
  me,
  game,
  busy,
  ranked,
  practise,
  practiseText,
  onRanked,
  onPractise,
  canPractise = true,
  canRank = true,
}: {
  me: Me | undefined;
  game: "best" | "duel" | "mistake" | "campus" | "quest";
  busy: boolean;
  ranked: ReactNode;
  practise: ReactNode;
  practiseText?: string;
  onRanked: () => void;
  onPractise: () => void;
  canPractise?: boolean;
  canRank?: boolean;
}) {
  const stop = whyNot(me, game);
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      <li data-colour="yellow" className="game-card flex flex-col gap-4 rounded-3xl p-5">
        <div className="grow">
          <h3 className="text-2xl font-extrabold">🏆 Play ranked</h3>
          <p className="mt-1">{stop ?? ranked}</p>
          {!stop && me ? (
            <p className="mt-2 font-semibold">
              {me.left[game] ?? ATTEMPTS} of {ATTEMPTS} left{" "}
              {game === "quest" ? "this week" : "today"}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          disabled={busy || stop !== null || !canRank}
          className={buttonClass("cta", "bg-deep text-white hover:bg-deep/90 disabled:opacity-50")}
          onClick={onRanked}
        >
          Play ranked
        </button>
      </li>
      <li data-colour="blue" className="game-card flex flex-col gap-4 rounded-3xl p-5">
        <div className="grow">
          <h3 className="text-2xl font-extrabold">🌱 Just practise</h3>
          <p className="mt-1">{practise}</p>
        </div>
        <button
          type="button"
          disabled={busy || !canPractise}
          className={buttonClass("outline", "bg-white/60 disabled:opacity-50")}
          onClick={onPractise}
        >
          {practiseText ?? "Just practise"}
        </button>
      </li>
    </ul>
  );
}
