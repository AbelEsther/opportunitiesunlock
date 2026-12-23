import { Search } from "lucide-react";

/** The same search on every admin list. It looks through the list as the person types. */
export function SearchBox({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block max-w-md font-semibold">
      {label}
      <span className="relative mt-2 block">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          type="search"
          className="min-h-12 w-full rounded-xl border-2 border-input bg-background pl-12 pr-4 font-normal"
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </span>
    </label>
  );
}

/** True if every word typed is somewhere in these details, in any order. */
export const matches = (search: string, details: readonly (string | null | undefined)[]) => {
  const text = details.join(" ").toLowerCase();
  return search
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
};
