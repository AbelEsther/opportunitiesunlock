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
    {
      name: "People",
      items: [
        part("overview", "Overview"),
        part("applications", "Mentor applications"),
        part("consent", "Parental consent"),
        part("students", "Students"),
        part("mentors", "Mentors"),
        part("schools", "Schools"),
        part("tutor", "AI tutor use"),
      ],
    },
    {
      name: "Messages and reports",
      items: [
        part("messages", "Contact messages"),
        part("reports", "Class and quiz reports"),
        part("impact", "Impact"),
      ],
    },
    {
      name: "Tools",
      items: [
        { to: "/live-classes/host", label: "Schedule a class" },
        { to: "/live-quizzes/host", label: "Create a live quiz" },
        { to: "/study-tutor", label: `Open the ${site.tutorLabel}` },
      ],
    },
  ];
  return (
    <WithSideMenu title="Admin menu" base="/admin" current={current} groups={groups}>
      {children}
    </WithSideMenu>
  );
}
