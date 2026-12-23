import { Link } from "@tanstack/react-router";

import { buttonClass } from "@/components/site/buttons";
import { wat } from "@/lib/live/time";
import type { RoomRow } from "@/lib/study/group-games";

const stateOf = (row: RoomRow) =>
  row.over
    ? "Ended"
    : row.done
      ? "You have played"
      : row.started
        ? "You have not finished"
        : row.joined
          ? "You have joined"
          : row.mine
            ? "Your game"
            : `Invited by ${row.host}`;

export function RoomList({ rows }: { rows: RoomRow[] }) {
  return (
    <ul className="max-w-3xl divide-y border-y">
      {rows.map((row) => (
        <li
          key={row.code}
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4"
        >
          <span className="min-w-0 flex-1 basis-56 break-words">
            <strong className="block text-lg">{row.title}</strong>
            {stateOf(row)}. {row.players} {row.players === 1 ? "player" : "players"}.{" "}
            {row.over ? "Ended" : "Open until"} {wat(row.closes_at)}.
          </span>
          <Link
            to="/game-room/with/$code"
            params={{ code: row.code }}
            className={buttonClass(
              !row.over && !row.done && !row.mine ? "cta" : "outline",
              "min-h-11",
            )}
          >
            {row.over || row.done || row.mine ? "Open" : "Play"}
            <span className="sr-only"> {row.title}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
