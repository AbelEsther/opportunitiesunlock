import { useState, type ReactNode } from "react";

import { smallButton } from "@/components/site/Mailbox";

import { Ask } from "./Ask";

/** A white box in what is open. */
export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border bg-background p-4 @3xl:p-5">
      <h4 className="mb-3 text-lg font-bold">{title}</h4>
      {children}
    </section>
  );
}
export function Facts({ rows }: { rows: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className="grid gap-3 @4xl:grid-cols-2 [&_dd]:break-words [&_dt]:font-semibold">
      {rows.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export type Option = { id: string; name: string };

/** Choose from a list, then press a button. Nothing changes until then. */
export function Choose({
  label,
  options,
  button,
  busy,
  disabled = false,
  confirm,
  onChoose,
}: {
  label: string;
  options: readonly Option[];
  button: string;
  busy: boolean;
  disabled?: boolean;
  /** Asks first, and says what will happen. */
  confirm?: (option: Option) => ReactNode;
  onChoose: (id: string) => void;
}) {
  const [picked, setPicked] = useState("");
  // Someone may have moved while this was open.
  const option = options.find(({ id }) => id === picked);
  const go = () => {
    if (!option) return;
    onChoose(option.id);
    setPicked("");
  };
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <select
        aria-label={label}
        className="min-h-11 w-full min-w-0 max-w-sm flex-1 basis-56 rounded-full border-2 border-input bg-background px-4 disabled:opacity-60"
        disabled={disabled || busy}
        value={option?.id ?? ""}
        onChange={(event) => setPicked(event.target.value)}
      >
        <option value="">{label}</option>
        {options.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
      {confirm && option ? (
        <Ask cta label={button} title={`${button}: ${option.name}?`} busy={busy} onYes={go}>
          {confirm(option)}
        </Ask>
      ) : (
        <button
          type="button"
          disabled={!option || busy || disabled}
          className={smallButton("cta", "disabled:opacity-60")}
          onClick={go}
        >
          {button}
        </button>
      )}
    </div>
  );
}
