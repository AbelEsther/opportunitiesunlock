import { Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";

import type { LiveEvent } from "@/lib/live/use-events";

export function EventRows({
  events,
  links = true,
}: {
  events: readonly LiveEvent[];
  /** False for a mentor, who may not be invited to what their student is invited to. */
  links?: boolean;
}) {
  return (
    <ul className="divide-y rounded-2xl border-2 border-foreground px-5">
      {events.map((event) => (
        <li key={event.id} className="py-3">
          {links ? (
            <Link
              to={event.kind === "class" ? "/live-classes/$id" : "/live-quizzes/$id"}
              params={{ id: event.id }}
              className="break-words text-lg font-bold text-primary underline underline-offset-4"
            >
              {event.title}
            </Link>
          ) : (
            <strong className="break-words text-lg">{event.title}</strong>
          )}
          <span className="block">
            {format(parseISO(event.date), "EEEE d MMMM")}, {event.time} (WAT). {event.detail}.
          </span>
        </li>
      ))}
    </ul>
  );
}
