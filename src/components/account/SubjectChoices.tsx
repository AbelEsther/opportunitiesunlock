import { Choice } from "@/components/study/Choice";
import { jambSubjects } from "@/lib/account/details";
import { isOther, makeOther, OTHER_LENGTH, otherText } from "@/lib/account/other-subject";
import { ENGLISH } from "@/lib/study/subjects";

import { Field } from "./fields";

export function SubjectChoices({
  chosen,
  onChange,
  title = "Subjects you can help with",
}: {
  chosen: readonly string[];
  onChange: (subjects: string[]) => void;
  title?: string;
}) {
  const other = otherText(chosen);
  const rest = chosen.filter((subject) => !isOther(subject));
  return (
    <fieldset>
      <legend className="font-semibold">{title}</legend>
      <div className="mt-3 flex flex-wrap gap-2">
        {[ENGLISH, ...jambSubjects].map((subject) => (
          <Choice
            key={subject}
            type="checkbox"
            name="mentor-subject"
            checked={chosen.includes(subject)}
            onChange={() =>
              onChange(
                chosen.includes(subject)
                  ? chosen.filter((other) => other !== subject)
                  : [...chosen, subject],
              )
            }
          >
            {subject}
          </Choice>
        ))}
        <Choice
          type="checkbox"
          name="mentor-subject"
          checked={other !== undefined}
          onChange={() => onChange(other === undefined ? [...rest, makeOther("")] : rest)}
        >
          Other
        </Choice>
      </div>
      {other === undefined ? null : (
        <div className="mt-4 max-w-md">
          <Field
            label="Which other subject?"
            hint="For example, Further Mathematics"
            required
            minLength={2}
            maxLength={OTHER_LENGTH}
            autoComplete="off"
            value={other}
            onChange={(event) => onChange([...rest, makeOther(event.target.value)])}
          />
        </div>
      )}
    </fieldset>
  );
}
