import { useState } from "react";

import { Field, FormError, SelectField } from "@/components/account/fields";
import { smallButton } from "@/components/site/Mailbox";
import { change } from "@/lib/account/groups";
import { proofs, useOutcome, type Outcome } from "@/lib/account/support";
import { wat } from "@/lib/live/time";

import { Ask } from "./Ask";
import { Card } from "./Choose";
import { useAction } from "./People";

/** Where a student was admitted. It counts in the results only once someone has seen proof. */
export function OutcomeCard({ id, name }: { id: string; name: string }) {
  const { data, isPending, isError } = useOutcome(id);
  const { busy, error, run } = useAction();
  const [editing, setEditing] = useState(false);
  if (isPending || isError) return null;
  const save = (p: Record<string, unknown> | null) =>
    run(() => change("save_outcome", { p_student: id, p })).then((done) => {
      if (done) setEditing(false);
    });
  return (
    <Card title="Admission after JAMB">
      {editing ? (
        <OutcomeForm old={data} busy={busy} onSave={save} onCancel={() => setEditing(false)} />
      ) : (
        <>
          {data ? (
            <p className="mb-3 break-words">
              <strong>
                {data.course}, {data.institution}, {data.year}
              </strong>
              <span className="block text-muted-foreground">
                {data.proof && data.verified_at
                  ? `Verified by ${data.verified_by ?? "a former administrator"}, ${wat(data.verified_at)}. Seen: ${proofs[data.proof].replace(/^T/, "t")}.`
                  : "Not verified yet, so it is not counted in any report."}
              </span>
            </p>
          ) : (
            <p className="mb-3">Nothing recorded.</p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={smallButton()} onClick={() => setEditing(true)}>
              {data ? "Change" : "Record an admission"}
            </button>
            {data ? (
              <Ask
                label="Remove"
                title={`Remove the admission recorded for ${name}?`}
                busy={busy}
                onYes={() => void save(null)}
              >
                It will no longer be counted in the results.
              </Ask>
            ) : null}
          </div>
        </>
      )}
      <FormError>{error}</FormError>
    </Card>
  );
}

function OutcomeForm({
  old,
  busy,
  onSave,
  onCancel,
}: {
  old: Outcome | null;
  busy: boolean;
  onSave: (p: Record<string, unknown>) => Promise<void>;
  onCancel: () => void;
}) {
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void onSave(Object.fromEntries(new FormData(event.currentTarget)));
      }}
    >
      <Field
        name="institution"
        label="University, polytechnic or college"
        required
        minLength={2}
        maxLength={120}
        defaultValue={old?.institution}
      />
      <Field
        name="course"
        label="Course"
        required
        minLength={2}
        maxLength={120}
        defaultValue={old?.course}
      />
      <Field
        name="year"
        type="number"
        label="Year of admission"
        required
        min={2024}
        max={new Date().getFullYear() + 1}
        defaultValue={old?.year ?? new Date().getFullYear()}
      />
      <SelectField name="proof" label="What proof have you seen?" defaultValue={old?.proof ?? ""}>
        <option value="">None yet. Save it as not verified</option>
        {Object.entries(proofs).map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </SelectField>
      <p className="text-muted-foreground">
        Do not ask for a JAMB password or profile code. The student can show you the page.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className={smallButton("cta")}>
          Save
        </button>
        <button type="button" className={smallButton()} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
