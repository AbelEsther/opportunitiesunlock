import { Link } from "@tanstack/react-router";
import { Menu } from "lucide-react";
import { useState } from "react";

import { buttonClass } from "@/components/site/buttons";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { AdminSection } from "@/lib/account/admin-sections";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

/** How many people or messages are waiting in each section, where we know it. */
export type Waiting = Partial<Record<AdminSection, number>>;

const groups: { name: string; sections: [AdminSection, string][] }[] = [
  {
    name: "People",
    sections: [
      ["overview", "Overview"],
      ["applications", "Mentor applications"],
      ["consent", "Parental consent"],
      ["students", "Students"],
      ["mentors", "Mentors"],
      ["schools", "Schools"],
    ],
  },
  {
    name: "Messages and reports",
    sections: [
      ["messages", "Contact messages"],
      ["reports", "Class and quiz reports"],
      ["impact", "Impact"],
    ],
  },
];
const tools = [
  { to: "/live-classes/host", label: "Schedule a class" },
  { to: "/live-quizzes/host", label: "Create a live quiz" },
  { to: "/study-tutor", label: site.tutorLabel },
] as const;

const item =
  "flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3 py-2 font-medium hover:bg-secondary";

function Items({
  current,
  waiting,
  onChoose,
}: {
  current: AdminSection;
  waiting: Waiting;
  onChoose?: () => void;
}) {
  return (
    <nav aria-label="Admin sections" className="grid gap-5">
      {groups.map(({ name, sections }) => (
        <div key={name}>
          <p className="px-3 text-sm font-semibold text-muted-foreground">{name}</p>
          <ul className="mt-1 grid gap-0.5">
            {sections.map(([id, label]) => (
              <li key={id}>
                <Link
                  to="/admin"
                  search={id === "overview" ? {} : { section: id }}
                  resetScroll={false}
                  aria-current={id === current ? "page" : undefined}
                  className={cn(
                    item,
                    id === current && "bg-foreground text-background hover:bg-foreground",
                  )}
                  {...(onChoose ? { onClick: onChoose } : {})}
                >
                  <span>{label}</span>
                  {waiting[id] ? (
                    <span className="shrink-0 rounded-full bg-cta px-2.5 text-sm font-bold text-cta-foreground">
                      {waiting[id]}
                      <span className="sr-only"> waiting</span>
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div>
        <p className="px-3 text-sm font-semibold text-muted-foreground">Tools</p>
        <ul className="mt-1 grid gap-0.5">
          {tools.map(({ to, label }) => (
            <li key={to}>
              <Link to={to} className={item}>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

/** A side panel on wide screens, and a button that slides the same list in on smaller ones. */
export function AdminMenu({ current, waiting }: { current: AdminSection; waiting: Waiting }) {
  const [open, setOpen] = useState(false);
  const total = Object.values(waiting).reduce((sum, count) => sum + count, 0);
  return (
    <>
      <div className="mb-8 lg:hidden print:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger className={buttonClass("outline")}>
            <Menu className="size-5" aria-hidden="true" />
            Admin menu
            {total ? (
              <span className="rounded-full bg-cta px-2.5 text-sm font-bold text-cta-foreground">
                {total}
                <span className="sr-only"> waiting</span>
              </span>
            ) : null}
          </SheetTrigger>
          <SheetContent side="left" className="w-[85%] overflow-y-auto">
            <SheetHeader className="mb-5 text-left">
              <SheetTitle className="text-2xl">Admin menu</SheetTitle>
              <SheetDescription className="sr-only">Choose a section to open.</SheetDescription>
            </SheetHeader>
            <Items current={current} waiting={waiting} onChoose={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </div>
      <aside className="hidden lg:block print:hidden">
        <div className="sticky top-6 max-h-[calc(100dvh-3rem)] overflow-y-auto rounded-2xl border p-3 py-5">
          <Items current={current} waiting={waiting} />
        </div>
      </aside>
    </>
  );
}
