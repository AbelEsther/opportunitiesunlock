import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown, Menu } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { buttonClass } from "@/components/site/buttons";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { resourceLinks } from "@/lib/site";
import { cn } from "@/lib/utils";

type Page =
  | "/admin"
  | "/dashboard"
  | "/settings"
  | "/live-classes/host"
  | "/live-classes"
  | "/live-quizzes"
  | "/study-plan"
  | "/practice"
  | "/game-room"
  | "/my-progress"
  | "/my-notes"
  | "/study-tutor"
  | (typeof resourceLinks)[number]["to"];

export type SideItem = { label: string; count?: number | undefined } & (
  | { to: Page }
  /** A part of the page the menu is on. The first part has no name in the address. */
  | {
      section: string;
      /** Other parts that open from this item, as tabs on its page. */
      holds?: string[];
    }
);
/** A group without a name is set apart by a space only. */
export type SideGroup = {
  name?: string;
  items: SideItem[];
  /** Its name is a button that opens and closes the list. */
  folds?: boolean;
};

export type SideMenuProps = {
  title: string;
  /** Whose menu it is: their picture and name are at the top. */
  person?: ReactNode;
  base: "/admin" | "/dashboard";
  /** The part of the dashboard that is open, or that goes with the page they are on. Null when none does. */
  current: string | null;
  groups: SideGroup[];
};

const itemClass =
  "flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border-2 border-input bg-background px-4 py-2 font-semibold hover:border-foreground hover:bg-secondary";

const currentClass = "border-foreground bg-foreground! text-background hover:bg-foreground!";

export function Count({ children }: { children: number | undefined }) {
  return children ? (
    <span className="shrink-0 rounded-full bg-cta px-2.5 text-sm font-bold text-cta-foreground">
      {children}
      <span className="sr-only"> waiting</span>
    </span>
  ) : null;
}

function Items({
  title,
  base,
  current,
  groups,
  onChoose,
}: SideMenuProps & { onChoose?: () => void }) {
  const home = useRouterState({ select: ({ location }) => location.pathname }) === base;
  return (
    <nav aria-label={title} className="grid gap-5">
      {groups.map(({ name, items, folds }) => (
        <Group key={items[0]?.label} name={name} items={items} folds={folds === true}>
          <ul
            className={cn(
              "grid gap-2",
              name && "mt-2",
              folds && "ml-3 border-l-2 border-input pl-3",
            )}
          >
            {items.map((item) => {
              const open =
                "section" in item &&
                current !== null &&
                (item.section === current || item.holds?.includes(current) === true);
              return (
                <li key={item.label}>
                  {"to" in item ? (
                    <Link
                      to={item.to}
                      className={itemClass}
                      activeProps={{ className: currentClass }}
                      {...(onChoose ? { onClick: onChoose } : {})}
                    >
                      {item.label}
                    </Link>
                  ) : (
                    <Link
                      to={base}
                      search={
                        (item.section === "overview" ? {} : { section: item.section }) as never
                      }
                      // On the dashboard itself, the side bar stays where it is.
                      resetScroll={!home}
                      activeProps={{}}
                      // Without this, Overview counts as open in every part of the dashboard.
                      activeOptions={{ exact: true, includeSearch: true }}
                      aria-current={open ? "page" : undefined}
                      className={cn(itemClass, open && currentClass)}
                      {...(onChoose ? { onClick: onChoose } : {})}
                    >
                      <span>{item.label}</span>
                      <Count>{item.count}</Count>
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </Group>
      ))}
    </nav>
  );
}

/** Kept while they move between pages, so a list they opened or closed stays that way. */
const unfolded = new Map<string, boolean>();

function Group({
  name,
  items,
  folds,
  children,
}: {
  name: string | undefined;
  items: SideItem[];
  folds: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const path = useRouterState({
    select: ({ location }) => location.pathname.replace(/(.)\/$/, "$1"),
  });
  const inside = folds && items.some((item) => "to" in item && item.to === path);
  const [open, setOpen] = useState(() => inside || unfolded.get(name ?? "") === true);
  const change = (next: boolean) => {
    unfolded.set(name ?? "", next);
    setOpen(next);
  };
  // Someone who opens one of its pages from the top menu sees which one it is.
  useEffect(() => {
    if (inside) setOpen(true);
  }, [inside, path]);
  if (!folds)
    return (
      <div>
        {name ? <p className="px-3 text-sm font-semibold text-muted-foreground">{name}</p> : null}
        {children}
      </div>
    );
  return (
    <div ref={box} className="scroll-mb-16">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        className={cn(itemClass, inside && !open && currentClass)}
        onClick={() => {
          change(!open);
          // It is the last button, so its list would open out of sight.
          if (!open)
            window.requestAnimationFrame(() => box.current?.scrollIntoView({ block: "nearest" }));
        }}
      >
        {name}
        <ChevronDown
          className={cn("size-5 shrink-0 transition-transform", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>
      <div id={id} hidden={!open}>
        {children}
      </div>
    </div>
  );
}

/** On smaller screens, a button beside Back at the top of the page. It slides the list in. */
export function MenuButton(menu: SideMenuProps) {
  const [open, setOpen] = useState(false);
  const total = menu.groups
    .flatMap(({ items }) => items)
    .reduce((sum, { count }) => sum + (count ?? 0), 0);
  return (
    <div className="lg:hidden print:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger className={buttonClass("outline", "min-h-11 bg-background px-4")}>
          <Menu className="size-5" aria-hidden="true" />
          Menu
          <Count>{total}</Count>
        </SheetTrigger>
        <SheetContent side="left" className="flex w-[85%] flex-col gap-0 overflow-hidden p-0">
          <SheetHeader className={menu.person ? "sr-only" : "px-6 pt-6 text-left"}>
            <SheetTitle className={menu.person ? "sr-only" : "text-2xl"}>{menu.title}</SheetTitle>
            <SheetDescription className="sr-only">Choose what to open.</SheetDescription>
          </SheetHeader>
          {menu.person ? (
            <div className="shrink-0 border-b px-6 pb-2 pt-6" onClickCapture={() => setOpen(false)}>
              {menu.person}
            </div>
          ) : null}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-20 pt-4">
            <Items {...menu} onChoose={() => setOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

/** How far down the list they were, so that it is in the same place on the next page. */
let scrolled = 0;

/** The same list in a side panel on wide screens. It stays where it is while the page moves. */
export function SidePanel(menu: SideMenuProps) {
  const box = useRef<HTMLDivElement>(null);
  useStillTop();
  const size = menu.groups.flatMap(({ items }) => items).length;
  const address = useRouterState({ select: ({ location }) => location.href });
  useLayoutEffect(() => {
    if (box.current) box.current.scrollTop = scrolled;
  }, []);
  // Someone who came from the top menu sees which button is open, even if the list was further down.
  useLayoutEffect(() => {
    const show = () => {
      const list = box.current;
      const open = list?.querySelector("nav [aria-current=page]");
      if (!list || !open) return;
      const all = list.getBoundingClientRect();
      const one = open.getBoundingClientRect();
      if (one.top < all.top || one.bottom > all.bottom)
        list.scrollTop += one.top - all.top - (all.height - one.height) / 2;
      scrolled = list.scrollTop;
    };
    show();
    // Again before the page is painted, because the router puts back the old place of every list it knows.
    const again = window.requestAnimationFrame(show);
    return () => window.cancelAnimationFrame(again);
    // The list can grow once the account has loaded.
  }, [address, size]);
  return (
    <aside className="row-span-2 hidden py-6 lg:block print:hidden">
      <div className="side-panel flex flex-col overflow-hidden rounded-2xl border bg-background">
        {/* Their picture and name stay in place, and only the list below moves. */}
        {menu.person ? <div className="shrink-0 border-b px-3 pb-2 pt-4">{menu.person}</div> : null}
        <div
          ref={box}
          onScroll={(event) => (scrolled = event.currentTarget.scrollTop)}
          className="side-list min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 pb-16 pt-4"
        >
          <Items {...menu} />
        </div>
      </div>
    </aside>
  );
}

/** Tells styles.css how tall the bars and the header are, so that they and the side menu stay still. */
function useStillTop() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const bars = document.getElementById("top-bars");
    const header = document.getElementById("page-header");
    if (!header || typeof ResizeObserver === "undefined") return;
    root.dataset["sideMenu"] = "on";
    const measure = () => {
      root.style.setProperty("--bars", `${bars?.offsetHeight ?? 0}px`);
      root.style.setProperty("--page-header", `${header.offsetHeight}px`);
    };
    measure();
    const watch = new ResizeObserver(measure);
    if (bars) watch.observe(bars);
    watch.observe(header);
    return () => {
      watch.disconnect();
      delete root.dataset["sideMenu"];
    };
  }, []);
}
