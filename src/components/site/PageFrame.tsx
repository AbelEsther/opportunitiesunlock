import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { WhoseMenu } from "@/components/account/WhoseMenu";
import { useSessionUser } from "@/lib/account/session";
import { useStaff } from "@/lib/account/staff";
import { useOnline } from "@/lib/app/use-app";
import { planLinks, practiceLinks, resourceLinks, site, type MenuLinks } from "@/lib/site";
import { cn } from "@/lib/utils";

import { ContactLink } from "./ContactLink";
import { AccountMenu, JoinButton } from "./AccountMenu";
import { BackArrow } from "./BackArrow";
import { DropMenu } from "./DropMenu";
import { Wordmark } from "./Logo";
import { Notifications } from "./Notifications";
import { GameLink, PlanMenu } from "./PlanMenu";
import { MenuButton, SidePanel, type SideMenuProps } from "./SideMenu";
import { SiteFooter } from "./SiteFooter";

const linkClass =
  "inline-flex min-h-11 items-center rounded-full px-3 font-semibold hover:bg-secondary md:px-4";
/** Two rows of three on phones, or two in a row with large text. One line on wider screens. */
const navClass = cn(
  linkClass,
  "justify-center whitespace-nowrap px-0.5 text-[0.9375rem] lg:px-2 lg:text-base min-[1400px]:px-3",
);
const activeProps = { className: "bg-deep! text-deep-foreground hover:bg-deep!" };

/** The top of every page that has, or may have, a side menu. */
export function PageHeader() {
  const online = useOnline();
  const user = useSessionUser();
  const path = useRouterState({ select: ({ location }) => location.pathname });
  const under = (links: MenuLinks) => links.some(({ to }) => path.startsWith(to));
  const inPlan = under(planLinks) || path.startsWith("/weekly-quiz");
  const staff = useStaff();
  return (
    <header id="page-header" className="border-b bg-background print:hidden">
      <div className="mx-auto flex max-w-[84rem] flex-wrap items-center justify-between gap-x-4 px-4 py-2 sm:px-6 xl:h-20 xl:flex-nowrap xl:py-0">
        <Link
          to="/"
          className="shrink-0 rounded-md"
          aria-label={`${site.name} ${site.byline.toLowerCase()}, home`}
        >
          <Wordmark />
        </Link>
        <div className="flex items-center gap-1 xl:order-last">
          <Notifications />
          {user ? (
            <AccountMenu
              short="word"
              className={cn(
                linkClass,
                ["/account", "/dashboard", "/settings", "/admin"].includes(path) &&
                  activeProps.className,
              )}
            />
          ) : (
            <JoinButton />
          )}
        </div>
        <nav
          aria-label="Study"
          className="-mx-2 grid w-full grid-cols-[repeat(auto-fit,minmax(6.75rem,1fr))] py-1 lg:flex lg:justify-start xl:ml-auto xl:w-auto"
        >
          <Link to="/" className={navClass}>
            {site.homeLabel}
          </Link>
          {staff ? null : (
            <DropMenu
              label={site.practiceLabel}
              links={practiceLinks}
              className={cn(navClass, "w-full", under(practiceLinks) && activeProps.className)}
            />
          )}
          <PlanMenu
            active={activeProps.className}
            className={navClass}
            open={cn(navClass, "w-full", inPlan && activeProps.className)}
          />
          <Link to="/live-classes" className={navClass} activeProps={activeProps}>
            {site.classesLabel}
          </Link>
          <Link to="/live-quizzes" className={navClass} activeProps={activeProps}>
            {site.liveQuizzesLabel}
          </Link>
          {staff === "mentor" ? (
            <GameLink className={navClass} active={activeProps.className} />
          ) : null}
          {staff ? null : (
            <Link to="/study-tutor" className={navClass} activeProps={activeProps}>
              {site.tutorLabel}
            </Link>
          )}
          <DropMenu
            label={site.resourcesLabel}
            links={resourceLinks}
            className={cn(navClass, "w-full", under(resourceLinks) && activeProps.className)}
          />
          <ContactLink className={navClass} active={activeProps.className} />
        </nav>
      </div>
      {online ? null : (
        <p role="status" className="bg-deep px-4 py-2 text-center font-medium text-deep-foreground">
          You are offline. Practice, your plan and My Notes still work. The tutor and your account
          need internet.
        </p>
      )}
    </header>
  );
}

/** Everything below the header: the side menu for someone who has one, the title, the page and the footer. */
export function PageFrame({
  menu: bar,
  title,
  intro,
  under,
  children,
}: {
  menu: SideMenuProps | null;
  title: string;
  intro?: ReactNode;
  /** Shown under the title, on its colour. */
  under?: ReactNode;
  children: ReactNode;
}) {
  const menu = bar ? { ...bar, person: <WhoseMenu /> } : null;
  const width = menu ? "max-w-[84rem]" : "max-w-6xl";
  return (
    <>
      {/* The title and the page share one edge, with the side menu beside them and the footer. */}
      <div className="isolate grid flex-1 overflow-x-clip">
        <div
          className={cn(
            "mx-auto grid w-full grid-cols-[minmax(0,1fr)] grid-rows-[1fr_auto] px-4 sm:px-6",
            width,
            menu && "lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-x-10",
          )}
        >
          {menu ? <SidePanel {...menu} /> : null}
          {/* The page keeps its place here with or without a menu, so nothing typed is lost when one appears. */}
          <main key="page" id="main" className="min-w-0">
            {/* The colour behind the title runs across the screen, and like the footer it starts to the right of the side menu. */}
            <div
              className={cn(
                "relative min-w-0 pb-10 pt-4 before:absolute before:-inset-x-[100vw] before:inset-y-0 before:-z-10 before:bg-tint md:pb-14 md:pt-6",
                menu && "lg:before:-left-5 lg:before:rounded-bl-3xl",
              )}
            >
              <div className="mb-3 flex flex-wrap items-center gap-x-5">
                {menu ? <MenuButton {...menu} /> : null}
                <BackArrow />
              </div>
              <h1 className="text-4xl font-bold md:text-5xl">{title}</h1>
              {intro ? (
                <div className="mt-4 max-w-2xl text-lg text-muted-foreground">{intro}</div>
              ) : null}
              {under}
            </div>
            <div className="py-10 md:py-14">{children}</div>
          </main>
          <SiteFooter beside menu={menu !== null} />
        </div>
      </div>
    </>
  );
}
