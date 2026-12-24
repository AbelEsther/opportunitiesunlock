import { useState } from "react";

import { FormError, SelectField } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { friendly } from "@/lib/account/details";
import { isMissing } from "@/lib/live/api";
import { plural } from "@/components/admin/board";

/** Before something starts. */
export function ExtraTimeChoice({
  label = "Extra time",
  name,
  value,
  onChange,
}: {
  label?: string;
  name?: string;
  value: number;
  onChange: (minutes: number) => void;
}) {
  return (
    <SelectField
      label={label}
      {...(name ? { name } : {})}
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
    >
      <option value={0}>None</option>
      {[2, 5, 10].map((minutes) => (
        <option key={minutes} value={minutes}>
          {minutes} minutes more
        </option>
      ))}
    </SelectField>
  );
}

/** For the person who runs it, while it is open. Everyone gets the same. */
export function AddTime({
  choices,
  note,
  onAdd,
}: {
  choices: readonly number[];
  note: string;
  onAdd: (minutes: number) => Promise<unknown>;
}) {
  const [minutes, setMinutes] = useState(choices[1] ?? choices[0]!);
  const [state, setState] = useState<"idle" | "busy">("idle");
  const [added, setAdded] = useState("");
  const [error, setError] = useState("");
  const add = async () => {
    setState("busy");
    setAdded("");
    setError("");
    try {
      await onAdd(minutes);
      setAdded(`${plural(minutes, "minute")} added for everyone.`);
    } catch (problem) {
      setError(
        isMissing(problem)
          ? "Adding time has not been switched on yet."
          : friendly(problem as Error),
      );
    }
    setState("idle");
  };
  return (
    <section
      aria-label="Extra time for everyone"
      className="grid max-w-3xl gap-2 rounded-2xl bg-tint px-5 py-4"
    >
      <div className="flex flex-wrap items-end gap-3">
        <SelectField
          label="Extra time for everyone"
          value={minutes}
          onChange={(event) => setMinutes(Number(event.target.value))}
        >
          {choices.map((choice) => (
            <option key={choice} value={choice}>
              {plural(choice, "minute")}
            </option>
          ))}
        </SelectField>
        <button
          type="button"
          disabled={state === "busy"}
          className={buttonClass("cta", "disabled:opacity-60")}
          onClick={() => void add()}
        >
          {state === "busy" ? "Adding…" : "Add time"}
        </button>
      </div>
      <p className="text-muted-foreground">{note}</p>
      <p role="status" className="font-semibold empty:hidden">
        {added}
      </p>
      <FormError>{error}</FormError>
    </section>
  );
}
