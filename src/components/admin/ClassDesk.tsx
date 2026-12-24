import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { FormError } from "@/components/account/fields";
import { ScheduleClassHere } from "@/components/live/HostTools";
import type { ClassSearch } from "@/components/live/ScheduleClass";
import { buttonClass } from "@/components/site/buttons";
import type { ClassTab } from "@/lib/account/admin-sections";
import {
  askerKind,
  classState,
  useClassBoard,
  wasMoved,
  type Asker,
  type BoardClass,
  type BoardRequest,
  type ClassState,
} from "@/lib/account/class-board";
import { call, useAction } from "@/lib/live/api";
import { endOf, lasts, useNow, wat, watClock } from "@/lib/live/time";
import { call as ask } from "@/lib/study/sync";
import { cn } from "@/lib/utils";

import { BoardState, hostLine, Pill, plural, Tabs } from "./board";
import { matches, SearchBox } from "./SearchBox";

/** Schedule a class, and see every request and every class with its history. */
export function ClassDesk({ tab, group = false }: { tab: ClassTab; group?: boolean }) {
  const query = useClassBoard(group);
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [start, setStart] = useState<ClassSearch>();
  const { requests = [], classes = [] } = query.data ?? {};
  const waiting = requests.filter(({ closed }) => !closed).length;
  const count = (value: number) => (query.data ? ` (${value})` : "");
  return (
    <div className="grid gap-8">
      <Tabs
        section="schedule"
        group={group}
        tab={tab}
        tabs={[
          ["form", "Schedule a class"],
          ["requested", `Requested classes${count(waiting)}`],
          ["classes", `Scheduled classes${count(classes.length)}`],
        ]}
      />
      {tab === "form" ? (
        <ScheduleClassHere key={start?.request ?? "new"} search={start} />
      ) : (
        <section aria-labelledby="desk">
          <h2 id="desk" className="text-3xl font-bold">
            {tab === "requested" ? "Requested classes" : "Scheduled classes"}
          </h2>
          <p className="mt-2 max-w-2xl text-lg">
            {tab === "requested"
              ? group
                ? "Topics that your students and teachers have asked for."
                : "Topics that students, mentors and schools have asked for."
              : group
                ? "Your group’s classes, and your teachers’ own, with each change. Classes are cancelled, never erased, so they stay here."
                : "Every class, with who set it up and each change. Classes are cancelled, never erased, so they stay here."}{" "}
            Times are Nigerian time.
          </p>
          {!query.data ? (
            <BoardState query={query} />
          ) : (
            <div className="mt-6">
              <SearchBox
                label={`Search ${tab === "requested" ? "requests" : "classes"}`}
                placeholder={group ? "Topic or name" : "Topic, name, email or school"}
                value={search}
                onChange={setSearch}
              />
              {tab === "requested" ? (
                <Requested
                  requests={requests.filter((item) =>
                    matches(search, [item.subject, item.topic, ...item.askers.map(askerWords)]),
                  )}
                  classes={classes}
                  removes={group ? "group" : "team"}
                  onSchedule={(item) => {
                    setStart({ request: item.id, subject: item.subject, topic: item.topic });
                    void navigate({
                      to: group ? "/dashboard" : "/admin",
                      search: { section: "schedule" } as never,
                    });
                  }}
                />
              ) : (
                <Scheduled
                  classes={classes.filter((item) =>
                    matches(search, [
                      item.title,
                      item.subject,
                      item.topic,
                      item.teacher,
                      hostLine(item),
                      ...item.askers.map(askerWords),
                    ]),
                  )}
                />
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

const askerWords = (asker: Asker) =>
  [askerKind[asker.kind], asker.name, asker.email, asker.school].join(" ");

function Askers({ askers }: { askers: Asker[] }) {
  if (!askers.length) return <p>The person who asked has deleted their account.</p>;
  const list = (
    <ul className="mt-2 grid gap-3">
      {askers.map((asker) => (
        <li key={asker.kind + asker.name + (asker.email ?? "")} className="break-words">
          <span className="font-semibold">{askerKind[asker.kind]}:</span> {asker.name}
          {asker.kind !== "school" && asker.school ? `, ${asker.school}` : ""}
          <span className="block text-muted-foreground">
            {asker.email ? (
              <>
                <a
                  href={`mailto:${asker.email}`}
                  className="break-all underline underline-offset-4"
                >
                  {asker.email}
                </a>
                ,{" "}
              </>
            ) : null}
            {asker.at ? `asked ${wat(asker.at)}` : "date not kept"}
          </span>
        </li>
      ))}
    </ul>
  );
  // A popular topic can have hundreds.
  return askers.length <= 3 ? (
    <div>
      <p className="font-semibold">Requested by</p>
      {list}
    </div>
  ) : (
    <details>
      <summary className="min-h-11 cursor-pointer font-semibold text-primary">
        Requested by {askers.length} people
      </summary>
      {list}
    </details>
  );
}

function Requested({
  requests,
  classes,
  removes,
  onSchedule,
}: {
  requests: BoardRequest[];
  classes: BoardClass[];
  /** A group removes a request only from its own list. */
  removes: "team" | "group";
  onSchedule: (item: BoardRequest) => void;
}) {
  const { run, busy, error } = useAction();
  const now = useNow();
  if (!requests.length) return <p className="mt-6 text-lg">Nothing here.</p>;
  return (
    <>
      <FormError>{error}</FormError>
      <ul className="mt-6 max-w-3xl divide-y border-y">
        {requests.map((item) => {
          const made = classes.find(({ id }) => id === item.class_id);
          return (
            <li key={item.id} className="grid gap-3 py-6">
              <p className="flex flex-wrap items-center gap-2 text-lg font-bold">
                <span className="break-words">{item.topic}</span>
                <Pill strong={!item.closed}>
                  {!item.closed ? "Waiting" : item.class_id ? "Scheduled" : "Removed"}
                </Pill>
              </p>
              <p>
                {item.subject}, first asked {wat(item.created_at)}
              </p>
              <Askers askers={item.askers} />
              {made ? (
                <p>
                  {made.open === false ? (
                    <strong>{made.title}</strong>
                  ) : (
                    <Link
                      to="/live-classes/$id"
                      params={{ id: made.id }}
                      className="font-semibold text-primary underline underline-offset-4"
                    >
                      {made.title}
                    </Link>
                  )}
                  , {wat(made.starts_at)} ({stateName[classState(made, now)].toLowerCase()})
                </p>
              ) : null}
              {item.closed ? null : (
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    className={buttonClass("cta", "min-h-11")}
                    onClick={() => onSchedule(item)}
                  >
                    Schedule this class
                  </button>
                  <button
                    type="button"
                    className={buttonClass("outline", "min-h-11")}
                    aria-label={`Remove the request for ${item.topic}`}
                    disabled={busy}
                    onClick={() =>
                      void run(() =>
                        removes === "group"
                          ? ask<void>("group_remove_request", { p_id: item.id })
                          : call("close_request", { p_id: item.id }),
                      )
                    }
                  >
                    Remove
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

const stateName: Record<ClassState, string> = {
  upcoming: "Upcoming",
  ongoing: "On now",
  completed: "Completed",
  cancelled: "Cancelled",
};
const filters = ["all", "upcoming", "ongoing", "completed", "moved", "cancelled"] as const;
type Filter = (typeof filters)[number];

function Scheduled({ classes }: { classes: BoardClass[] }) {
  const now = useNow();
  const [filter, setFilter] = useState<Filter>("all");
  const pick = (name: Filter) =>
    classes.filter((item) =>
      name === "all" ? true : name === "moved" ? wasMoved(item) : classState(item, now) === name,
    );
  const shown = pick(filter);
  return (
    <>
      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Show classes that are">
        {filters.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={filter === name}
            onClick={() => setFilter(name)}
            className={cn(
              "min-h-11 rounded-full border px-4 font-semibold",
              filter === name ? "border-foreground bg-secondary" : "hover:border-foreground",
            )}
          >
            {name === "all" ? "All" : name === "moved" ? "Moved" : stateName[name]} (
            {pick(name).length})
          </button>
        ))}
      </div>
      {shown.length ? (
        <ul className="mt-6 max-w-3xl divide-y border-y">
          {shown.map((item) => (
            <ClassRow key={item.id} item={item} now={now} />
          ))}
        </ul>
      ) : (
        <p className="mt-6 text-lg">Nothing here.</p>
      )}
    </>
  );
}

export function ClassRow({ item, now }: { item: BoardClass; now: number }) {
  const state = classState(item, now);
  return (
    <li className="grid gap-3 py-6">
      <p className="flex flex-wrap items-center gap-2 text-lg font-bold">
        <span className="break-words">{item.title}</span>
        <Pill strong={state === "ongoing"}>{stateName[state]}</Pill>
        {wasMoved(item) ? <Pill>Moved</Pill> : null}
      </p>
      <div className="grid gap-1">
        <p className="font-semibold">
          {wat(item.starts_at)} to {watClock(endOf(item))} ({lasts(item.minutes)})
        </p>
        <p className="break-words">
          {item.subject}, {item.topic}
        </p>
        <p className="break-words">Set up by {hostLine(item)}</p>
        {item.teacher !== item.host ? (
          <p>
            Taught by {item.teacher}
            {item.host_kind !== "mentor" && item.school ? `, ${item.school}` : ""}
          </p>
        ) : null}
        <p>
          {plural(item.invited, "student")} invited
          {state === "completed" ? `, ${item.attended} marked as attended` : ""}
        </p>
      </div>
      {item.askers.length ? <Askers askers={item.askers} /> : null}
      <div className="rounded-2xl bg-tint px-5 py-4">
        <p className="font-semibold">History</p>
        <ol className="mt-2 grid gap-2">
          {item.events.map(({ id, kind, from, to, at, by }) => (
            <li key={id} className="break-words">
              {kind === "scheduled"
                ? `Scheduled on ${wat(at)}${to ? ` for ${wat(to)}` : ""}`
                : kind === "moved"
                  ? `Moved on ${wat(at)} from ${from ? wat(from) : ""} to ${to ? wat(to) : ""}`
                  : `Cancelled on ${wat(at)}`}
              {by ? ` by ${by}` : ""}
            </li>
          ))}
          {item.cancelled && !item.events.some(({ kind }) => kind === "cancelled") ? (
            <li>Cancelled, before we began to keep the date</li>
          ) : null}
          {state === "completed" ? <li>Ended {wat(new Date(endOf(item)).toISOString())}</li> : null}
        </ol>
      </div>
      {item.open === false ? null : (
        <Link
          to="/live-classes/$id"
          params={{ id: item.id }}
          aria-label={`Open the class ${item.title}`}
          className={buttonClass("outline", "min-h-11 justify-self-start")}
        >
          Open the class
        </Link>
      )}
    </li>
  );
}
