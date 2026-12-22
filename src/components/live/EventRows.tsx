import { Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";

import type { LiveEvent } from "@/lib/live/use-events";

export function EventRows({ events }: { events: readonly LiveEvent[] }) {
  return (
    <ul className="divide-y rounded-2xl border-2 border-foreground px-5">
      {events.map((event) => (
        <li key={event.id} className="py-3">
          <Link
            to={event.kind === "class" ? "/live-classes/$id" : "/live-quizzes/$id"}
            params={{ id: event.id }}
            className="break-words text-lg font-bold text-primary underline underline-offset-4"
          >
            {event.title}
          </Link>
          <span className="block">
            {format(parseISO(event.date), "EEEE d MMMM")}, {event.time} (WAT). {event.detail}.
          </span>
        </li>
      ))}
    </ul>
  );
}
