import { mentorTimes, readTime, timeNames, type MentorTime } from "@/lib/account/mentor-time";
import { site } from "@/lib/site";

import { SelectField } from "./fields";
import type { MentorWith } from "./WithSchool";

/** Asked at mentor registration, and again in the form after it, where the answer is saved. */
export function MentorTimeField({
  chosen,
  value,
  onChange,
}: {
  /** Who they will mentor with. */
  chosen: MentorWith | undefined;
  value: MentorTime | undefined;
  onChange: (value: MentorTime | undefined) => void;
}) {
  const who = {
    us: ` with ${site.owner}`,
    school: " with your school or organisation",
    none: "",
  };
  return (
    <SelectField
      label={`How long would you like to mentor${chosen ? who[chosen] : ""}?`}
      required
      value={value ?? ""}
      onChange={(event) => onChange(readTime(event.target.value))}
    >
      <option value="">Choose</option>
      {mentorTimes.map((time) => (
        <option key={time} value={time}>
          {timeNames[time]}
        </option>
      ))}
    </SelectField>
  );
}
