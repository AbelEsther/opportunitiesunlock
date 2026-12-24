import { useState } from "react";

import { Field, FormError, SelectField } from "@/components/account/fields";
import { TextArea } from "@/components/live/parts";
import { smallButton } from "@/components/site/Mailbox";
import { change } from "@/lib/account/groups";
import { nigerianToday, useFollowUps, type FollowUp } from "@/lib/account/support";

import { useAction } from "./People";

const inDays = (days: number) => {
  const day = new Date(`${nigerianToday()}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
};

/** Asks an administrator to contact someone by a date. */
export function FollowUpForm({
  person,
  old,
  reason = "",
  onDone,
}: {
  person: string;
  old?: FollowUp;
  reason?: string;
  onDone: () => void;
}) {
  const { data } = useFollowUps();
  const { busy, error, run } = useAction();
  const [form, setForm] = useState({
    reason: old?.reason ?? reason,
    assigned_to: old?.assigned_to ?? "",
    due: old?.due ?? inDays(3),
  });
  const set = (part: Partial<typeof form>) => setForm({ ...form, ...part });
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void run(() =>
          change("save_follow_up", { p: { ...form, id: old?.id ?? "", person_id: person } }),
        ).then((done) => {
          if (done) onDone();
        });
      }}
    >
      <TextArea
        label="Why do they need contacting?"
        required
        minLength={3}
        maxLength={500}
        value={form.reason}
        onChange={(event) => set({ reason: event.target.value })}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Who will contact them?"
          required
          value={form.assigned_to}
          onChange={(event) => set({ assigned_to: event.target.value })}
        >
          <option value="">Choose an administrator</option>
          {data?.admins.map(({ id, name, me }) => (
            <option key={id} value={id}>
              {name}
              {me ? " (you)" : ""}
            </option>
          ))}
        </SelectField>
        <Field
          label="By when?"
          type="date"
          required
          min={old && old.due < nigerianToday() ? old.due : nigerianToday()}
          value={form.due}
          onChange={(event) => set({ due: event.target.value })}
        />
      </div>
      <FormError>{error}</FormError>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className={smallButton("cta")}>
          {busy ? "Saving…" : "Save the follow-up"}
        </button>
        <button type="button" className={smallButton()} onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** A button that opens the form, for a person’s own page. */
export function StartFollowUp({ person, reason }: { person: string; reason?: string }) {
  const [open, setOpen] = useState(false);
  const { data } = useFollowUps();
  // Not until the database part is there.
  if (!data) return null;
  const waiting = data.items.filter((item) => item.person_id === person && !item.resolved_at);
  if (open)
    return (
      <div className="w-full rounded-2xl border bg-background p-4">
        <FollowUpForm
          person={person}
          {...(reason ? { reason } : {})}
          onDone={() => setOpen(false)}
        />
      </div>
    );
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" className={smallButton()} onClick={() => setOpen(true)}>
        Set a follow-up
      </button>
      {waiting.length ? (
        <span className="text-muted-foreground">
          Open already:{" "}
          {waiting.map(({ assignee, due }) => `${assignee ?? "nobody"}, by ${due}`).join("; ")}
        </span>
      ) : null}
    </div>
  );
}
