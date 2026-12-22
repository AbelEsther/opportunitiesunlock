import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { buttonClass } from "@/components/site/buttons";
import { classPhase, lasts, watClock, watDay, watParts } from "@/lib/live/time";
import type { LiveClass } from "@/lib/live/types";

import { forWhom } from "./parts";

export function ClassList({ items, now }: { items: readonly LiveClass[]; now: number }) {
  return (
    <ul className="divide-y border-y">
      {items.map((item) => {
        const phase = classPhase(item, now);
        const { number, month } = watParts(item.starts_at);
        const joinable = !item.cancelled && (phase === "open" || phase === "live");
        return (
          <li
            key={item.id}
            className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-4 py-6 md:grid-cols-[auto_minmax(0,1fr)_auto] md:items-center"
          >
            <div
              className="arch flex h-24 w-[4.5rem] flex-col items-center justify-center self-start bg-deep pt-3 text-deep-foreground"
              aria-hidden="true"
            >
              <span className="font-display text-3xl font-extrabold leading-none">{number}</span>
              <span className="mt-1 font-semibold">{month}</span>
            </div>
            <div className="min-w-0">
              <h3 className="break-words text-xl font-bold">
                {item.title}
                {item.cancelled ? (
                  <span className="ml-2 inline-block rounded-full bg-destructive px-3 py-0.5 align-middle font-sans text-sm font-semibold tracking-normal text-destructive-foreground">
                    Cancelled
                  </span>
                ) : phase === "live" ? (
                  <span className="ml-2 inline-block rounded-full bg-cta px-3 py-0.5 align-middle font-sans text-sm font-semibold tracking-normal text-cta-foreground">
                    On now
                  </span>
                ) : null}
              </h3>
              <p className="mt-1 break-words font-semibold">
                {item.subject}: {item.topic}
              </p>
              <p className="mt-1">
                {watDay(item.starts_at)}, {watClock(item.starts_at)} (WAT), {lasts(item.minutes)}
              </p>
              <p className="mt-1 text-muted-foreground">
                {item.teacher_name === item.host_name ? "" : `Taught by ${item.teacher_name}. `}
                Hosted by {item.host_name}. For {forWhom(item, item.mine)}.
              </p>
            </div>
            <Link
              to="/live-classes/$id"
              params={{ id: item.id }}
              aria-label={`${joinable ? "Go to class" : phase === "over" && item.replay_url ? "Watch replay" : "See details"}: ${item.title}`}
              className={buttonClass(
                joinable ? "cta" : "outline",
                "col-start-2 justify-self-start md:col-start-3",
              )}
            >
              {joinable
                ? "Go to class"
                : phase === "over" && item.replay_url
                  ? "Watch replay"
                  : "See details"}
              {joinable ? <ArrowRight className="size-5" aria-hidden="true" /> : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
