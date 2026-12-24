import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { FormError, SelectField } from "@/components/account/fields";
import { TextArea } from "@/components/live/parts";
import { smallButton } from "@/components/site/Mailbox";
import { Loading } from "@/components/study/StudyPage";
import type { AdminData } from "@/lib/account/admin";
import { change } from "@/lib/account/groups";
import { dayText } from "@/lib/account/mentor-asks";
import { isLate, notReady, useFollowUps, type FollowUp } from "@/lib/account/support";
import { wat } from "@/lib/live/time";
import { cn } from "@/lib/utils";

import { FollowUpForm } from "./FollowUpForm";
import { useAction } from "./People";
import { withNumber } from "./PeopleDesk";
import { matches, SearchBox } from "./SearchBox";

const views = { open: "Open", mine: "Mine", late: "Late", resolved: "Resolved" };
type View = keyof typeof views;
const inView = (item: FollowUp, view: View) =>
  view === "resolved"
    ? item.resolved_at !== null
    : item.resolved_at === null &&
      (view === "open" || (view === "mine" ? item.mine : isLate(item)));

/** Who has been asked to contact whom, by when, and what happened. */
export function FollowUps({ data }: { data: AdminData }) {
  const query = useFollowUps();
  const [view, setView] = useState<View>("open");
  const [search, setSearch] = useState("");
  const [person, setPerson] = useState<string | null>(null);
  const items = query.data?.items ?? [];
  const shown = items.filter(
    (item) =>
      inView(item, view) && matches(search, [item.person, item.assignee ?? "", item.reason]),
  );
  return (
    <section aria-labelledby="follow-ups">
      <h2 id="follow-ups" className="text-3xl font-bold">
        Follow-ups
      </h2>
      <p className="mb-5 mt-2 max-w-3xl text-lg">
        Ask an administrator to contact a student or mentor by a date, and record what happened.
        Only administrators see these. Report a safeguarding worry under Message report instead.
      </p>
      {query.isError ? (
        <p className="text-lg">{notReady(query.error)}</p>
      ) : !query.data ? (
        <Loading />
      ) : (
        <>
          {person === null ? (
            <button
              type="button"
              className={smallButton("cta", "mb-6")}
              onClick={() => setPerson("")}
            >
              Add a follow-up
            </button>
          ) : (
            <div className="mb-8 grid max-w-2xl gap-4 rounded-2xl border-2 border-foreground p-5">
              <SelectField
                label="Who needs contacting?"
                value={person}
                onChange={(event) => setPerson(event.target.value)}
              >
                <option value="">Choose a person</option>
                {(
                  [
                    ["Students", data.students],
                    ["Mentors", data.mentors],
                  ] as const
                ).map(([label, people]) => (
                  <optgroup key={label} label={label}>
                    {[...people]
                      .sort((a, b) => a.full_name.localeCompare(b.full_name))
                      .map((row) => (
                        <option key={row.user_id} value={row.user_id}>
                          {withNumber(row)}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </SelectField>
              {person ? (
                <FollowUpForm person={person} onDone={() => setPerson(null)} />
              ) : (
                <button
                  type="button"
                  className={smallButton("outline", "justify-self-start")}
                  onClick={() => setPerson(null)}
                >
                  Cancel
                </button>
              )}
            </div>
          )}
          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Show">
            {(Object.keys(views) as View[]).map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={view === name}
                className={cn(
                  "min-h-11 rounded-full border-2 border-foreground px-4 font-semibold",
                  view === name ? "bg-foreground text-background" : "hover:bg-secondary",
                )}
                onClick={() => setView(name)}
              >
                {views[name]} ({items.filter((item) => inView(item, name)).length})
              </button>
            ))}
          </div>
          <SearchBox
            label="Search follow-ups"
            placeholder="Person, administrator or reason"
            value={search}
            onChange={setSearch}
          />
          {shown.length ? (
            <ul className="mt-5 grid max-w-4xl gap-4">
              {shown.map((item) => (
                <Item key={item.id} item={item} />
              ))}
            </ul>
          ) : (
            <p className="mt-5 text-lg">{items.length ? "Nothing here." : "No follow-ups yet."}</p>
          )}
        </>
      )}
    </section>
  );
}

function Item({ item }: { item: FollowUp }) {
  const { busy, error, run } = useAction();
  const [note, setNote] = useState("");
  const [doing, setDoing] = useState<"note" | "edit" | null>(null);
  const late = isLate(item);
  const finish = (done: boolean) => {
    if (!done) return;
    setNote("");
    setDoing(null);
  };
  return (
    <li className={cn("grid gap-3 rounded-2xl border p-5", late && "border-2 border-destructive")}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <Link
          to="/admin"
          search={{
            section: item.kind === "student" ? "students" : "mentors",
            open: item.person_id,
          }}
          className="min-w-0 break-words text-lg font-semibold text-primary underline underline-offset-4"
        >
          {item.person}
        </Link>
        <strong className={late ? "text-destructive" : undefined}>
          {item.resolved_at
            ? `Resolved ${wat(item.resolved_at)}`
            : `${late ? "Late. It was due" : "Due"} ${dayText(item.due)}`}
        </strong>
      </div>
      <p className="whitespace-pre-line break-words">{item.reason}</p>
      <p className="break-words text-muted-foreground">
        For {item.assignee ?? "nobody now. Choose someone else"}
        {item.mine ? " (you)" : ""}. Set by {item.created_by ?? "a former administrator"},{" "}
        {wat(item.created_at)}
        {item.resolved_at ? `. Resolved by ${item.resolved_by ?? "a former administrator"}` : ""}.
      </p>
      {item.notes.length ? (
        <ul className="grid gap-2 border-l-4 pl-4">
          {item.notes.map((one) => (
            <li key={one.at} className="break-words">
              <span className="whitespace-pre-line">{one.body}</span>
              <span className="block text-sm text-muted-foreground">
                {one.by ?? "A former administrator"}, {wat(one.at)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {doing === "edit" ? (
        <FollowUpForm person={item.person_id} old={item} onDone={() => setDoing(null)} />
      ) : doing === "note" ? (
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void run(() => change("add_follow_up_note", { p_id: item.id, p_body: note })).then(
              finish,
            );
          }}
        >
          <TextArea
            label="What happened?"
            hint="For example, called and left a message."
            required
            maxLength={1000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              className={smallButton("cta")}
              onClick={() =>
                void run(() =>
                  change("set_follow_up", { p_id: item.id, p_resolved: true, p_note: note }),
                ).then(finish)
              }
            >
              Mark as resolved
            </button>
            <button type="submit" disabled={busy || !note.trim()} className={smallButton()}>
              Save the note only
            </button>
            <button type="button" className={smallButton()} onClick={() => setDoing(null)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          {item.resolved_at ? (
            <button
              type="button"
              disabled={busy}
              className={smallButton()}
              onClick={() =>
                void run(() => change("set_follow_up", { p_id: item.id, p_resolved: false }))
              }
            >
              Open it again
            </button>
          ) : (
            <>
              <button type="button" className={smallButton("cta")} onClick={() => setDoing("note")}>
                Add a note or resolve
              </button>
              <button type="button" className={smallButton()} onClick={() => setDoing("edit")}>
                Change
              </button>
            </>
          )}
        </div>
      )}
      <FormError>{error}</FormError>
    </li>
  );
}
