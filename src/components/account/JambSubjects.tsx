import { jambSubjects } from "@/lib/account/details";

import { SelectField } from "./fields";

/** The three subjects a student chooses beside Use of English. */
export function JambSubjects({
  title = "Your JAMB subjects",
  subjects,
  onChange,
}: {
  title?: string;
  subjects: readonly string[];
  onChange: (subjects: string[]) => void;
}) {
  return (
    <fieldset className="grid gap-4 rounded-2xl bg-tint p-5">
      <legend className="float-left font-semibold">{title}</legend>
      <p className="clear-both">Use of English, and:</p>
      {subjects.map((subject, index) => (
        <SelectField
          key={index}
          label={`Subject ${index + 2}`}
          required
          value={subject}
          onChange={(event) =>
            onChange(subjects.map((old, i) => (i === index ? event.target.value : old)))
          }
        >
          <option value="">Choose</option>
          {jambSubjects.map((name) => (
            <option key={name} disabled={name !== subject && subjects.includes(name)}>
              {name}
            </option>
          ))}
        </SelectField>
      ))}
    </fieldset>
  );
}
