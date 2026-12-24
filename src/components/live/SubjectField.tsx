import { useState } from "react";

import { Field, SelectField } from "@/components/account/fields";
import { jambSubjects } from "@/lib/account/details";

const subjects: readonly string[] = ["Use of English", ...jambSubjects];

/** Hosts can teach a listed subject or name another one, without changing the JAMB bank. */
export function SubjectField({
  value,
  onChange,
  disabled = false,
}: {
  value: string;
  onChange: (subject: string) => void;
  disabled?: boolean;
}) {
  const [other, setOther] = useState(Boolean(value && !subjects.includes(value)));
  return (
    <div className="grid gap-4">
      <SelectField
        label="Subject"
        required
        disabled={disabled}
        value={other ? "Other" : value}
        onChange={(event) => {
          const next = event.target.value;
          setOther(next === "Other");
          onChange(next === "Other" ? "" : next);
        }}
      >
        <option value="">Choose a subject</option>
        {subjects.map((name) => (
          <option key={name}>{name}</option>
        ))}
        <option value="Other">Other</option>
      </SelectField>
      {other ? (
        <Field
          label="Write the subject"
          required
          disabled={disabled}
          minLength={2}
          maxLength={60}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : null}
    </div>
  );
}
