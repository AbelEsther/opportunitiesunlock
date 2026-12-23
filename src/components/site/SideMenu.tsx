import { Link } from "@tanstack/react-router";
import { Menu } from "lucide-react";
import { useState, type ReactNode } from "react";

import { buttonClass } from "@/components/site/buttons";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type Page =
  | "/live-classes"
  | "/live-classes/host"
  | "/live-quizzes"
  | "/live-quizzes/host"
  | "/study-plan"
  | "/practice"
  | "/game-room"
  | "/my-progress"
  | "/my-notes"
  | "/study-tutor"
  | "/settings"
  | "/contact";

export type SideItem = { label: string; count?: number | undefined } & (
  | { to: Page }
  /** A part of the page the menu is on. The first part has no name in the address. */
  | { section: string }
);
/** A group without a name is set apart by a space only. */
export type SideGroup = { name?: string; items: SideItem[] };

type MenuProps = {
  title: string;
  base: "/admin" | "/dashboard";
  current: string;
  groups: SideGroup[];
};

const itemClass =
  "flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3 py-2 font-medium hover:bg-secondary";

function Count({ children }: { children: number | undefined }) {
  return children ? (
    <span className="shrink-0 rounded-full bg-cta px-2.5 text-sm font-bold text-cta-foreground">
      {children}
      <span className="sr-only"> waiting</span>
    </span>
  ) : null;
}

function Items({ title, base, current, groups, onChoose }: MenuProps & { onChoose?: () => void }) {
  return (
    <nav aria-label={title} className="grid gap-5">
      {groups.map(({ name, items }) => (
        <div key={items[0]?.label}>
          {name ? <p className="px-3 text-sm font-semibold text-muted-foreground">{name}</p> : null}
          <ul className="mt-1 grid gap-0.5">
            {items.map((item) => (
              <li key={item.label}>
                {"to" in item ? (
                  <Link to={item.to} className={itemClass}>
                    {item.label}
                  </Link>
                ) : (
                  <Link
                    to={base}
                    search={(item.section === "overview" ? {} : { section: item.section }) as never}
                    resetScroll={false}
                    aria-current={item.section === current ? "page" : undefined}
                    className={cn(
                      itemClass,
                      item.section === current &&
                        "bg-foreground text-background hover:bg-foreground",
                    )}
                    {...(onChoose ? { onClick: onChoose } : {})}
                  >
                    <span>{item.label}</span>
                    <Count>{item.count}</Count>
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** A side panel on wide screens, and a button that slides the same list in on smaller ones. */
export function WithSideMenu({ children, ...menu }: MenuProps & { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const total = menu.groups
    .flatMap(({ items }) => items)
    .reduce((sum, { count }) => sum + (count ?? 0), 0);
  return (
    <div className="lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-10">
      <div className="mb-8 lg:hidden print:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger className={buttonClass("outline")}>
            <Menu className="size-5" aria-hidden="true" />
            {menu.title}
            <Count>{total}</Count>
          </SheetTrigger>
          <SheetContent side="left" className="w-[85%] overflow-y-auto">
            <SheetHeader className="mb-5 text-left">
              <SheetTitle className="text-2xl">{menu.title}</SheetTitle>
              <SheetDescription className="sr-only">Choose what to open.</SheetDescription>
            </SheetHeader>
            <Items {...menu} onChoose={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </div>
      <aside className="hidden lg:block print:hidden">
        <div className="sticky top-6 max-h-[calc(100dvh-3rem)] overflow-y-auto rounded-2xl border p-3 py-5">
          <Items {...menu} />
        </div>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
