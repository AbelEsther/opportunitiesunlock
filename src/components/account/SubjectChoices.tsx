import { Choice } from "@/components/study/Choice";
import { jambSubjects } from "@/lib/account/details";
import { ENGLISH } from "@/lib/study/subjects";

export function SubjectChoices({
  chosen,
  onChange,
}: {
  chosen: readonly string[];
  onChange: (subjects: string[]) => void;
}) {
  return (
    <fieldset>
      <legend className="font-semibold">Subjects you can help with</legend>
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
      </div>
    </fieldset>
  );
}
