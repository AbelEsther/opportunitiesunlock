import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { Confirm } from "@/components/live/Confirm";
import { TextArea } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { Choice } from "@/components/study/Choice";
import { Loading } from "@/components/study/StudyPage";
import { friendly } from "@/lib/account/details";
import { change } from "@/lib/account/groups";
import { days, times } from "@/lib/account/mentor-application";
import { ASKS, period, useMyAsks, when, type MentorAsk } from "@/lib/account/mentor-asks";
import { isMissing } from "@/lib/live/api";
import { wat, watDate } from "@/lib/live/time";

import { Field, FormError } from "./fields";

function useAsk() {
  const queries = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const send = async (name: string, args: Record<string, unknown>) => {
    setBusy(true);
    setError("");
    const result = await change(name, args);
    if (result.error) setError(friendly(result.error));
    await queries.invalidateQueries({ queryKey: ASKS });
    setBusy(false);
    return !result.error;
  };
  return { busy, error, send };
}

/** A mentor asks for students. An administrator of their group decides, and only then does a student show. */
export function MentorAsks({ id }: { id: string }) {
  const query = useMyAsks(id);
  if (query.isError)
    return (
      <p className="text-lg">
        {isMissing(query.error)
          ? "This will open soon."
          : "We could not load your requests. Check your connection."}
      </p>
    );
  if (!query.data) return <Loading />;
  const offer = query.data.find(
    ({ kind, status }) => kind === "places" && (status === "pending" || status === "approved"),
  );
  return (
    <section>
      <h2 className="text-3xl font-bold">Ask for students</h2>
      <p className="mb-8 mt-2 max-w-2xl text-lg">
        An administrator of your group answers every request. A student shows under My students once
        they approve.
      </p>
      <div className="grid items-start gap-8 xl:grid-cols-2">
        <OneStudent />
        {offer ? (
          <div className="rounded-2xl bg-tint p-5">
            <h3 className="text-2xl font-bold">Offer places</h3>
            <p className="mt-2">
              You have offered {offer.places} {offer.places === 1 ? "place" : "places"} until{" "}
              {period(offer).split(" to ")[1]}. {offer.given.length} filled so far. Cancel it below
              if you want to change it.
            </p>
          </div>
        ) : (
          <Places />
        )}
      </div>
      {query.data.length ? (
        <div className="mt-12">
          <h3 className="text-2xl font-bold">Your requests</h3>
          <ul className="mt-4 max-w-3xl divide-y border-y">
            {query.data.map((ask) => (
              <Row key={ask.id} ask={ask} />
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function OneStudent() {
  const { busy, error, send } = useAsk();
  const [who, setWho] = useState("");
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSent(false);
    if (!(await send("mentor_ask_student", { p_who: who, p_note: note }))) return;
    setSent(true);
    setWho("");
    setNote("");
  };
  return (
    <form className="grid gap-5 rounded-2xl bg-tint p-5" onSubmit={(event) => void submit(event)}>
      <div>
        <h3 className="text-2xl font-bold">Ask for a student you know</h3>
        <p className="mt-1">They must be in your group already.</p>
      </div>
      <Field
        label="Their full name or student number"
        hint="For example, Ada Obi, or 012."
        required
        maxLength={100}
        autoComplete="off"
        value={who}
        onChange={(event) => setWho(event.target.value)}
      />
      <TextArea
        label="A note for the administrator (optional)"
        maxLength={500}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      <FormError>{error}</FormError>
      {sent ? (
        <p role="status" className="font-semibold">
          Sent. An administrator will check it.
        </p>
      ) : null}
      <button type="submit" disabled={busy} className={buttonClass("cta", "justify-self-start")}>
        {busy ? "Sending…" : "Ask for this student"}
      </button>
    </form>
  );
}

function Places() {
  const { busy, error, send } = useAsk();
  const today = watDate(new Date().toISOString());
  const [chosenDays, setDays] = useState<string[]>([]);
  const [chosenTimes, setTimes] = useState<string[]>([]);
  const [from, setFrom] = useState(today);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void send("mentor_ask_places", {
      p: {
        places: form.get("places"),
        hours: form.get("hours"),
        from,
        until: form.get("until"),
        note: form.get("note"),
        days: days.filter((day) => chosenDays.includes(day)),
        times: chosenTimes,
      },
    });
  };
  const flip = (list: string[], name: string) =>
    list.includes(name) ? list.filter((other) => other !== name) : [...list, name];
  return (
    <form className="grid gap-5 rounded-2xl bg-tint p-5" onSubmit={submit}>
      <div>
        <h3 className="text-2xl font-bold">Offer places</h3>
        <p className="mt-1">
          Say how many students you can mentor, and when. The administrator chooses students and
          gives them to you.
        </p>
      </div>
      <div className="grid items-end gap-5 sm:grid-cols-2">
        <Field name="places" label="How many students?" type="number" min={1} max={100} required />
        <Field name="hours" label="Hours a week" type="number" min={1} max={40} required />
        <Field
          label="From"
          type="date"
          min={today}
          required
          value={from}
          onChange={(event) => setFrom(event.target.value)}
        />
        <Field name="until" label="Until" type="date" min={from || today} required />
      </div>
      <fieldset>
        <legend className="font-semibold">Days you are free</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {days.map((day) => (
            <Choice
              key={day}
              type="checkbox"
              name="ask-days"
              checked={chosenDays.includes(day)}
              onChange={() => setDays(flip(chosenDays, day))}
            >
              {day}
            </Choice>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="font-semibold">Times you are free, in Nigerian time</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {times.map(([name, text]) => (
            <Choice
              key={name}
              type="checkbox"
              name="ask-times"
              checked={chosenTimes.includes(name)}
              onChange={() => setTimes(flip(chosenTimes, name))}
            >
              {name}, {text.toLowerCase()}
            </Choice>
          ))}
        </div>
      </fieldset>
      <TextArea
        name="note"
        label="Anything else? (optional)"
        hint="For example, the subjects you would like to help with."
        maxLength={500}
      />
      <FormError>{error}</FormError>
      <button type="submit" disabled={busy} className={buttonClass("cta", "justify-self-start")}>
        {busy ? "Sending…" : "Send my offer"}
      </button>
    </form>
  );
}

const answers: Record<MentorAsk["status"], string> = {
  pending: "Waiting for an administrator",
  approved: "Approved",
  declined: "Not approved",
  cancelled: "You cancelled it",
  done: "All places filled",
  over: "The period has ended",
};
function Row({ ask }: { ask: MentorAsk }) {
  const { busy, error, send } = useAsk();
  const open = ask.status === "pending" || (ask.kind === "places" && ask.status === "approved");
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-4">
      <div className="min-w-0 flex-1 basis-60 break-words">
        <p className="text-lg font-semibold">
          {ask.kind === "student"
            ? ask.student?.name
            : `${ask.places} ${ask.places === 1 ? "place" : "places"}, ${period(ask)}`}
        </p>
        {ask.kind === "places" ? <p>{when(ask)}</p> : null}
        <p className="text-muted-foreground">
          {answers[ask.status]}. Asked {wat(ask.created_at)}.
          {ask.reason ? ` Reason: ${ask.reason}` : ""}
        </p>
        {ask.given.length ? <p>Given to you: {ask.given.join(", ")}.</p> : null}
        <FormError>{error}</FormError>
      </div>
      {open && !busy ? (
        <Confirm
          label="Cancel"
          title="Cancel this request?"
          text={
            ask.given.length
              ? "You will not be given more students. The ones you have stay with you."
              : "The administrator will not see it any more."
          }
          yes="Cancel it"
          onYes={() => void send("mentor_ask_cancel", { p_id: ask.id })}
        />
      ) : null}
    </li>
  );
}
