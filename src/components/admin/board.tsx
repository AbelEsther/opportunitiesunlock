import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Loading } from "@/components/study/StudyPage";
import type { AdminSection } from "@/lib/account/admin-sections";
import type { BoardClass } from "@/lib/account/class-board";
import { isMissing } from "@/lib/live/api";
import { cn } from "@/lib/utils";

/** The pills at the top of a section. The first tab has no name in the address. */
export function Tabs({
  section,
  tab,
  tabs,
  group = false,
}: {
  section: AdminSection;
  /** On the dashboard of a school or organisation, not on the admin pages. */
  group?: boolean;
  tab: string;
  tabs: readonly (readonly [name: string, label: string])[];
}) {
  return (
    <nav className="flex flex-wrap gap-2" aria-label="Show">
      {tabs.map(([name, label], index) => (
        <Link
          key={name}
          to={group ? "/dashboard" : "/admin"}
          search={{ section, ...(index ? { show: name } : {}) } as never}
          resetScroll={false}
          aria-current={tab === name ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 items-center rounded-full border-2 border-foreground px-4 font-semibold",
            tab === name ? "bg-foreground text-background" : "hover:bg-secondary",
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function Pill({ children, strong }: { children: ReactNode; strong?: boolean }) {
  return (
    <span
      className={cn(
        "rounded-full px-3 py-0.5 text-sm font-semibold",
        strong ? "bg-foreground text-background" : "bg-secondary",
      )}
    >
      {children}
    </span>
  );
}

/** What to show until there is a list. */
export function BoardState({ query }: { query: { isError: boolean; error: unknown } }) {
  if (!query.isError) return <Loading />;
  return (
    <p className="mt-6 text-lg">
      {isMissing(query.error)
        ? "This list is not switched on yet. It will appear here soon."
        : "We could not load this. Check your connection."}
    </p>
  );
}

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/** For example "Mrs Obi, mentor at Bright Future College, ada@example.com". */
export const hostLine = (
  item: Pick<BoardClass, "host" | "host_kind" | "host_email" | "school" | "open">,
) =>
  [
    item.host,
    item.host_kind === "admin"
      ? "administrator"
      : item.host_kind === "school"
        ? "school or organisation"
        : item.school
          ? `mentor at ${item.school}`
          : "mentor",
    // A school’s own lists have no emails.
    ...(item.open === undefined ? [item.host_email ?? "account deleted"] : []),
  ].join(", ");
