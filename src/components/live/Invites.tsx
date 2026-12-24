import type { Audience, People } from "@/lib/live/types";
import { cn } from "@/lib/utils";

import { Tick } from "./parts";

/** Who a class or quiz is for. Mentors can only invite their own linked students. */
export function Invites({
  admin,
  people,
  subject,
  audience,
  students,
  everyone = "All students",
  onChange,
}: {
  /** They can invite anyone in `people`, not only students they mentor. */
  admin: boolean;
  everyone?: string;
  people: People;
  subject: string;
  audience: Audience;
  students: readonly string[];
  onChange: (audience: Audience, students: string[]) => void;
}) {
  const options: [Audience, string][] = admin
    ? [
        ["all", everyone],
        ["subject", `Students taking ${subject || "the subject"}`],
        ["chosen", "Students I choose"],
      ]
    : [
        ["mentees", "All my linked students"],
        ["chosen", "Students I choose"],
      ];
  return (
    <fieldset>
      <legend className="font-semibold">Who is it for?</legend>
      <div className="mt-2 grid gap-2">
        {options.map(([value, label]) => (
          <label
            key={value}
            className={cn(
              "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-2",
              audience === value ? "border-primary bg-secondary" : "border-input",
            )}
          >
            <input
              type="radio"
              name="audience"
              className="size-5 shrink-0 accent-primary"
              checked={audience === value}
              onChange={() => onChange(value, [...students])}
            />
            {label}
          </label>
        ))}
      </div>
      {audience === "chosen" ? (
        people.students.length ? (
          <div className="mt-3 grid max-h-72 gap-1 overflow-y-auto rounded-xl border-2 border-input px-4 py-3">
            {people.students.map((student) => (
              <Tick
                key={student.id}
                label={student.name}
                hint={student.subjects.join(", ")}
                checked={students.includes(student.id)}
                onChange={(event) =>
                  onChange(
                    "chosen",
                    event.target.checked
                      ? [...students, student.id]
                      : students.filter((id) => id !== student.id),
                  )
                }
              />
            ))}
          </div>
        ) : (
          <p className="mt-3">You have no students to choose yet.</p>
        )
      ) : null}
    </fieldset>
  );
}
