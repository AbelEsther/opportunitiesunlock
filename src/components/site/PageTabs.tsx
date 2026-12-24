import { Link } from "@tanstack/react-router";

import { cn } from "@/lib/utils";

import { Count } from "./SideMenu";

/** The parts of one dashboard page, each with its own address. */
export function PageTabs({
  base,
  section,
  parts,
}: {
  base: "/admin" | "/dashboard";
  section: string;
  parts: readonly { section: string; label: string; count?: number | undefined }[];
}) {
  return (
    <nav aria-label="On this page" className="mb-8 border-b-2 print:hidden">
      <ul className="flex flex-wrap gap-x-6">
        {parts.map((part) => (
          <li key={part.section}>
            <Link
              to={base}
              search={{ section: part.section } as never}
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
              <Count>{part.count}</Count>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
