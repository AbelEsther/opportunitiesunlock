import type { Player, Room } from "@/lib/study/group-games";
import { cn } from "@/lib/utils";

const clock = (seconds: number) =>
  seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`;

function statusOf(player: Player, count: number) {
  if (player.right !== null && player.done)
    return `${player.right} of ${count}${player.seconds === null ? "" : `, ${clock(player.seconds)}`}`;
  if (player.done) return "Finished";
  if (player.started) return `Playing: ${player.answered} of ${count}`;
  return "Has not started";
}

/** Everyone in a game. The scores show once the person looking has played, or runs the game. */
export function Leaderboard({
  room,
  action,
}: {
  room: Room;
  action?: ((player: Player) => React.ReactNode) | undefined;
}) {
  if (!room.players.length) return <p className="text-lg">Nobody has joined yet.</p>;
  return (
    <ol className="max-w-2xl divide-y border-y">
      {room.players.map((player) => (
        <li
          key={player.name}
          className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 py-3", player.me && "bg-tint")}
        >
          <span
            className={cn(
              "arch flex h-12 w-9 shrink-0 items-center justify-center font-display text-lg font-bold",
              player.place === 1
                ? "bg-cta text-cta-foreground"
                : player.place
                  ? "bg-deep text-deep-foreground"
                  : "bg-secondary",
            )}
          >
            {player.place ? <span className="sr-only">Place </span> : null}
            {player.place ?? ""}
          </span>
          <span className="min-w-0 flex-1 basis-32 break-words text-lg font-semibold">
            {player.name}
            {player.me ? " (you)" : ""}
            {player.real && player.real !== player.name ? (
              <span className="block text-base font-normal text-muted-foreground">
                {player.real}
              </span>
            ) : null}
          </span>
          <span className="font-medium">{statusOf(player, room.count)}</span>
          {action?.(player)}
        </li>
      ))}
    </ol>
  );
}
