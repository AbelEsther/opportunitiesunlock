import { PageTabs } from "@/components/site/PageTabs";
import { partsWith } from "@/lib/account/admin-pages";
import type { AdminSection } from "@/lib/account/admin-sections";
import type { Waiting } from "@/lib/account/admin-waiting";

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
    <PageTabs
      base="/admin"
      section={section}
      parts={parts.map((part) => ({ ...part, count: waiting[part.section] }))}
    />
  );
}
