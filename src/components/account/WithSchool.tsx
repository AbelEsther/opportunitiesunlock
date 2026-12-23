import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

const options = [
  {
    school: false,
    title: `With ${site.owner}`,
    text: "You apply, we review it, and we link you with students.",
  },
  {
    school: true,
    title: "With my school",
    text: "You join your school’s account, and your school gives you its students.",
  },
] as const;

/** Asked when someone creates a mentor account, and again on the application page. */
export function WithSchool({
  school,
  onChange,
}: {
  school: boolean | null;
  onChange: (school: boolean) => void;
}) {
  return (
    <fieldset>
      <legend className="font-semibold">Who will you mentor with?</legend>
      <div className="mt-3 grid gap-3">
        {options.map((option) => (
          <label
            key={option.title}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-xl border-2 px-4 py-3",
              school === option.school ? "border-primary bg-secondary" : "border-input",
            )}
          >
            <input
              type="radio"
              name="with"
              required
              className="mt-0.5 size-5 shrink-0 accent-primary"
              checked={school === option.school}
              onChange={() => onChange(option.school)}
            />
            <span>
              <span className="block font-semibold">{option.title}</span>
              <span className="block text-muted-foreground">{option.text}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
