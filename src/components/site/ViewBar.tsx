import { useEffect, useState } from "react";

import { stopViewing, useStops, useViewing, viewAs, views, type View } from "@/lib/account/view-as";

const names: Record<View, string> = {
  student: "Student",
  mentor: "Mentor",
  school: "School admin",
  organisation: "Organisation admin",
  admin: "Admin",
};

/** Stays at the top while the Super Admin looks at the site as someone else. */
export function ViewBar() {
  const view = useViewing();
  const stops = useStops();
  const [said, setSaid] = useState(false);
  useEffect(() => {
    if (!stops) return;
    setSaid(true);
    const timer = window.setTimeout(() => setSaid(false), 5000);
    return () => window.clearTimeout(timer);
  }, [stops]);
  if (!view) return null;
  return (
    <aside
      aria-label="View as"
      className="sticky top-0 z-50 border-b-2 border-foreground bg-cta text-cta-foreground print:hidden"
    >
      <div className="mx-auto flex max-w-[84rem] flex-wrap items-center gap-x-2 gap-y-1 px-4 py-1.5 sm:gap-x-4 sm:px-6">
        <label className="flex items-center gap-2 font-semibold">
          <span>
            Viewing<span className="max-sm:sr-only"> as</span>
          </span>
          <select
            className="min-h-11 rounded-full border-2 border-foreground bg-background max-sm:w-40 px-3 text-foreground"
            value={view.as}
            onChange={(event) => viewAs(event.target.value as View, view.by)}
          >
            {views.map((name) => (
              <option key={name} value={name}>
                {names[name]}
              </option>
            ))}
          </select>
        </label>
        <p
          role="status"
          className={said ? "font-bold max-sm:order-last max-sm:w-full" : "max-sm:sr-only"}
        >
          {said ? "Stopped. Nothing is saved while you are viewing." : "Nothing you do is saved."}
        </p>
        <button
          type="button"
          className="ml-auto min-h-11 rounded-full bg-deep px-4 font-semibold text-deep-foreground"
          onClick={stopViewing}
        >
          <span className="sm:hidden">Leave</span>
          <span className="max-sm:hidden">Back to my account</span>
        </button>
      </div>
    </aside>
  );
}
