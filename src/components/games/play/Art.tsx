import type { CSSProperties, ReactNode } from "react";

import { faces, type Player } from "@/lib/games/data";
import { cn } from "@/lib/utils";

const nth = (i: number) => ({ "--i": i }) as CSSProperties;

export function Avatar({
  player,
  className = "size-12 text-2xl",
}: {
  player: Pick<Player, "avatar" | "colour">;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      data-colour={player.colour}
      className={cn("game-card grid shrink-0 place-content-center rounded-full", className)}
    >
      {faces[player.avatar] ?? "🌟"}
    </span>
  );
}

export type Colour = "orange" | "pink" | "teal" | "violet" | "yellow" | "blue";

export function GameCard({
  colour,
  face,
  name,
  about,
  index = 0,
  children,
  className,
}: {
  colour: Colour;
  face: string;
  name: string;
  about: ReactNode;
  index?: number;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <li
      data-colour={colour}
      style={nth(index)}
      className={cn("game-card game-lift game-pop flex flex-col rounded-3xl p-6", className)}
    >
      <span
        aria-hidden="true"
        style={nth(index)}
        className="game-float w-fit text-6xl leading-none"
      >
        {face}
      </span>
      <h2 className="mt-4 text-3xl font-extrabold">{name}</h2>
      <p className="mt-2 grow text-lg">{about}</p>
      {children ? <div className="mt-5 grid gap-4">{children}</div> : null}
    </li>
  );
}

/** The bold panel at the top of each game. */
export function Stage({
  children,
  faces: shapes = ["🎯", "⚡", "🏆", "📚"],
}: {
  children: ReactNode;
  faces?: readonly string[];
}) {
  return (
    <div className="on-colour relative overflow-hidden rounded-3xl bg-deep px-5 py-8 text-deep-foreground sm:px-10 sm:py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 text-5xl opacity-15 sm:opacity-25"
      >
        {shapes.map((shape, i) => (
          <span
            key={shape}
            style={{ ...nth(i), right: `${4 + i * 9}%`, top: `${[12, 58, 24, 66][i % 4]}%` }}
            className="game-float absolute"
          >
            {shape}
          </span>
        ))}
      </div>
      <div className="relative">{children}</div>
    </div>
  );
}

const colours = ["#f7941d", "#ec4899", "#14b8a6", "#8b5cf6", "#facc15", "#38bdf8"];
/** Falls once. Not shown to anyone who has asked for less movement or less data. */
export function Confetti() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {Array.from({ length: 36 }, (_, i) => (
        <span
          key={i}
          style={{
            ...nth(i),
            left: `${(i * 37) % 100}%`,
            background: colours[i % colours.length],
          }}
          className="game-confetti absolute top-0 h-4 w-2.5 rounded-sm"
        />
      ))}
    </div>
  );
}

export const place = (n: number) => (n === 1 ? "🥇" : n === 2 ? "🥈" : n === 3 ? "🥉" : String(n));
