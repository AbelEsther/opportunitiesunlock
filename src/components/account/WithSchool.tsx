import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

/** Who a mentor works with, as it is written in links: with us, with a school, or neither. */
export const mentorWith = ["school", "us", "none"] as const;
export type MentorWith = (typeof mentorWith)[number];

const options = [
  {
    kind: "us",
    title: `With ${site.owner}`,
    text: "You apply, we review it, and we link you with students.",
  },
  {
    kind: "school",
    title: "With my school or organisation",
    text: "You join its account, and it gives you its students.",
  },
  {
    kind: "none",
    title: "Other",
    text: "I am not linked to any school or organisation. You apply, and we review it before you can mentor.",
  },
] as const satisfies readonly { kind: MentorWith; title: string; text: string }[];

/** Asked when someone creates a mentor account, and again on the application page. */
export function WithSchool({
  chosen,
  onChange,
}: {
  chosen: MentorWith | undefined;
  onChange: (chosen: MentorWith) => void;
}) {
  return (
    <fieldset>
      <legend className="font-semibold">Who will you mentor with?</legend>
      <div className="mt-3 grid gap-3">
        {options.map(({ kind, title, text }) => (
          <label
            key={kind}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-xl border-2 px-4 py-3",
              chosen === kind ? "border-primary bg-secondary" : "border-input",
            )}
          >
            <input
              type="radio"
              name="with"
              required
              className="mt-0.5 size-5 shrink-0 accent-primary"
              checked={chosen === kind}
              onChange={() => onChange(kind)}
            />
            <span>
              <span className="block font-semibold">{title}</span>
              <span className="block text-muted-foreground">{text}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
