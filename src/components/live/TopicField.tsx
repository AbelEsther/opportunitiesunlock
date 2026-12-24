import { useState } from "react";

import { Field, SelectField } from "@/components/account/fields";

const OTHER = "Other";

/** A subject’s topics, and Other for one that is not on the list. The form reads it as `topic`. */
export function TopicField({
  topics,
  start = "",
  onTopic,
}: {
  topics: readonly string[];
  start?: string | undefined;
  /** For a form that keeps the topic itself. */
  onTopic?: (topic: string) => void;
}) {
  const [chosen, setChosen] = useState(start && !topics.includes(start) ? OTHER : start);
  const other = chosen === OTHER;
  return (
    <div className="grid content-start gap-4">
      <SelectField
        label="Topic"
        required
        {...(other ? {} : { name: "topic" })}
        value={chosen}
        onChange={(event) => {
          setChosen(event.target.value);
          onTopic?.(event.target.value === OTHER ? "" : event.target.value);
        }}
      >
        <option value="">Choose</option>
        {topics.map((name) => (
          <option key={name}>{name}</option>
        ))}
        <option value={OTHER}>Other</option>
      </SelectField>
      {other ? (
        <Field
          name="topic"
          label="Write the topic"
          required
          minLength={2}
          maxLength={120}
          autoComplete="off"
          defaultValue={topics.includes(start) ? "" : start}
          onChange={(event) => onTopic?.(event.target.value)}
        />
      ) : null}
    </div>
  );
}
