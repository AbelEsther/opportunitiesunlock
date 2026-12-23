import type { ReactNode } from "react";

import { WithSideMenu, type SideGroup } from "@/components/site/SideMenu";
import type { AdminSection } from "@/lib/account/admin-sections";
import { site } from "@/lib/site";

/** How many people or messages are waiting in each section, where we know it. */
export type Waiting = Partial<Record<AdminSection, number>>;

export function AdminMenu({
  current,
  waiting,
  children,
}: {
  current: AdminSection;
  waiting: Waiting;
  children: ReactNode;
}) {
  const part = (section: AdminSection, label: string) => ({
    section,
    label,
    count: waiting[section],
  });
  const groups: SideGroup[] = [
    { items: [part("overview", "Overview")] },
    {
      name: "Tools",
      items: [
        part("schedule", "Schedule a class"),
        part("quiz", "Create a live quiz"),
        part("study-tutor", site.tutorLabel),
      ],
    },
    {
      name: "People",
      items: [
        part("applications", "Mentor applications"),
        part("consent", "Parental consent"),
        part("students", "Students"),
        part("mentors", "Mentors"),
        part("schools", "Schools"),
        part("tutor", "AI tutor use"),
      ],
    },
    {
      items: [
        part("messages", "Contact messages"),
        part("reports", "Class and quiz reports"),
        part("impact", "Impact"),
      ],
    },
  ];
  return (
    <WithSideMenu title="Admin menu" base="/admin" current={current} groups={groups}>
      {children}
    </WithSideMenu>
  );
}
