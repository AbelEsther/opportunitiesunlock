import { Link } from "@tanstack/react-router";

import { Count } from "@/components/site/SideMenu";
import { partsWith } from "@/lib/account/admin-pages";
import type { AdminSection } from "@/lib/account/admin-sections";
import type { Waiting } from "@/lib/account/admin-waiting";
import { cn } from "@/lib/utils";

/** The parts of the page that is open, when it has more than one. */
export function AdminTabs({
  section,
  owner,
  waiting,
}: {
  section: AdminSection;
  owner: boolean;
  waiting: Waiting;
}) {
  const parts = partsWith(section, owner);
  if (parts.length < 2) return null;
  return (
    <nav aria-label="On this page" className="mb-8 border-b-2 print:hidden">
      <ul className="flex flex-wrap gap-x-6">
        {parts.map((part) => (
          <li key={part.section}>
            <Link
              to="/admin"
              search={{ section: part.section }}
              resetScroll={false}
              activeProps={{}}
              activeOptions={{ exact: true, includeSearch: true }}
              aria-current={part.section === section ? "page" : undefined}
              className={cn(
                "-mb-0.5 flex min-h-11 items-center gap-2 border-b-4 border-transparent py-2 font-semibold hover:border-input",
                part.section === section && "border-cta hover:border-cta",
              )}
            >
              {part.label}
              <Count>{waiting[part.section]}</Count>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
