import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import { useSideMenu } from "@/components/account/use-side-menu";
import { WhoseMenu } from "@/components/account/WhoseMenu";
import { BackArrow } from "@/components/site/BackArrow";
import { AccountMenu, JoinButton } from "@/components/site/AccountMenu";
import { DropMenu } from "@/components/site/DropMenu";
import { Wordmark } from "@/components/site/Logo";
import { buttonClass } from "@/components/site/buttons";
import { PlanMenu } from "@/components/site/PlanMenu";
import { Notifications } from "@/components/site/Notifications";
import { MenuButton, SidePanel } from "@/components/site/SideMenu";
import { SiteFooter } from "@/components/site/SiteFooter";
import { useSessionUser } from "@/lib/account/session";
import { isStudentPage, useStaff, type Staff } from "@/lib/account/staff";
import { offlineIsOld, saveForOffline } from "@/lib/app/offline";
import { useOnline } from "@/lib/app/use-app";
import { planLinks, resourceLinks, site, type MenuLinks } from "@/lib/site";
import { useIsSaved, useStudy } from "@/lib/study/store";
import { cn } from "@/lib/utils";

const linkClass =
  "inline-flex min-h-11 items-center rounded-full px-3 font-semibold hover:bg-secondary md:px-4";
/** Two rows of three on phones, or two in a row with large text. One line on wider screens. */
const navClass = cn(
  linkClass,
  "justify-center whitespace-nowrap px-0.5 text-[0.9375rem] lg:px-2 lg:text-base min-[1400px]:px-3",
);
const activeProps = { className: "bg-deep! text-deep-foreground hover:bg-deep!" };

/** Keeps a saved offline copy up to date after the site, the subjects or the week changes. */
function useFreshOfflineCopy(online: boolean) {
  const router = useRouter();
  const study = useStudy();
  const old = online && study !== null && offlineIsOld(study);
  useEffect(() => {
    if (!old) return;
    const timer = window.setTimeout(() => {
      // If this fails, the old copy still works, and we try again on the next page.
      saveForOffline(router, study).catch(() => undefined);
    }, 3000);
    return () => window.clearTimeout(timer);
    // Only when it becomes old, not on every answer the student gives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [old]);
}

export function StudyPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  const saved = useIsSaved();
  const online = useOnline();
  const user = useSessionUser();
  const path = useRouterState({ select: ({ location }) => location.pathname });
  const under = (links: MenuLinks) => links.some(({ to }) => path.startsWith(to));
  const inPlan = under(planLinks) || path.startsWith("/weekly-quiz");
  // Only on the pages themselves, so nothing pulls a student out of a quiz they are taking.
  const beside = planLinks.some(({ to }) => to === path.replace(/\/$/, "")) ? planLinks : null;
  const bar = useSideMenu();
  const menu = bar ? { ...bar, person: <WhoseMenu /> } : null;
  const staff = useStaff();
  const student = isStudentPage(path);
  // The tutor has its own note for visitors.
  const tutor = path.startsWith("/study-tutor");
  // Staff set games up. They do not play them.
  const game = /^\/game-room\/(best|duel|mistake|play|teaser)(\/|$)/.test(path);
  const barred = student || tutor || game ? staff : null;
  // Practice is the only studying that anyone can do without an account, as the owner asked.
  const visiting = student && !user;
  const width = menu ? "max-w-[84rem]" : "max-w-6xl";
  useFreshOfflineCopy(online);
  return (
    <div className="flex min-h-screen flex-col">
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
              <Link to="/practice" className={navClass} activeProps={activeProps}>
                {site.practiceLabel}
              </Link>
            )}
            <PlanMenu
              className={navClass}
              open={cn(navClass, "w-full", inPlan && activeProps.className)}
            />
            <Link to="/live-classes" className={navClass} activeProps={activeProps}>
              {site.classesLabel}
            </Link>
            <Link to="/live-quizzes" className={navClass} activeProps={activeProps}>
              {site.liveQuizzesLabel}
            </Link>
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
            <Link to="/contact" className={navClass}>
              {site.contactLabel}
            </Link>
          </nav>
        </div>
        {online ? null : (
          <p
            role="status"
            className="bg-deep px-4 py-2 text-center font-medium text-deep-foreground"
          >
            You are offline. Practice, your plan and My Notes still work. The tutor and your account
            need internet.
          </p>
        )}
      </header>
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
          <main key="page" className="min-w-0">
            {/* The colour behind the title runs across the whole screen, behind the side menu too. */}
            <div className="relative min-w-0 pb-10 pt-4 before:absolute before:-inset-x-[100vw] before:inset-y-0 before:-z-10 before:bg-tint md:pb-14 md:pt-6">
              <div className="mb-3 flex flex-wrap items-center gap-x-5">
                {menu ? <MenuButton {...menu} /> : null}
                <BackArrow />
              </div>
              <h1 className="text-4xl font-bold md:text-5xl">{title}</h1>
              {intro && !barred ? (
                <div className="mt-4 max-w-2xl text-lg text-muted-foreground">{intro}</div>
              ) : null}
              {beside && !menu && !staff ? (
                <nav
                  aria-label="In this section"
                  className="mt-6 flex flex-wrap gap-2 print:hidden"
                >
                  {beside.map(({ label, to }) => (
                    <Link
                      key={to}
                      to={to}
                      className="inline-flex min-h-11 items-center rounded-full border-2 border-foreground px-5 font-semibold hover:bg-secondary"
                      activeProps={{
                        className: "bg-foreground! text-background hover:bg-foreground!",
                      }}
                    >
                      {label}
                    </Link>
                  ))}
                </nav>
              ) : null}
            </div>
            <div className="py-10 md:py-14">
              {saved ? null : (
                <p role="alert" className="mb-8 rounded-xl border-2 border-destructive px-4 py-3">
                  This browser is not letting us save your work. You can carry on, but it will be
                  lost when you close the page. Try leaving private browsing or freeing some space.
                </p>
              )}
              {barred ? (
                <ForStudents staff={barred} tutor={tutor} game={game} />
              ) : visiting ? (
                user === null ? (
                  <JoinFirst />
                ) : (
                  <Loading />
                )
              ) : (
                children
              )}
            </div>
          </main>
          <SiteFooter beside menu={menu !== null} />
        </div>
      </div>
    </div>
  );
}

/** In place of a study plan or readiness test, for a visitor. */
function JoinFirst() {
  return (
    <div className="max-w-xl">
      <h2 className="text-2xl font-bold">You need a free account for this</h2>
      <p className="mt-2 text-lg">
        Join as a student to take the readiness test, get your own study plan and more. Anything you
        have done on this device can be added to your account when you log in.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/join" className={buttonClass("cta")}>
          {site.joinLabel}
        </Link>
        <Link to="/login" className={buttonClass("outline")}>
          {site.loginLabel}
        </Link>
      </div>
      <p className="mt-6 text-lg">
        No account?{" "}
        <Link to="/practice" className="font-semibold text-primary underline underline-offset-4">
          You can still practise
        </Link>
        .
      </p>
    </div>
  );
}

/** In place of a page for studying, for anyone who is not a student. */
function ForStudents({ staff, tutor, game }: { staff: Staff; tutor: boolean; game: boolean }) {
  if (game)
    return (
      <div className="max-w-xl">
        <h2 className="text-2xl font-bold">Students play this game</h2>
        <p className="mt-2 text-lg">
          You can set it up as a competition for your students in the {site.gamesLabel}.
        </p>
        <Link to="/game-room" className={buttonClass("cta", "mt-6")}>
          Open the {site.gamesLabel}
        </Link>
      </div>
    );
  const section = tutor ? "tutor" : "plans";
  return (
    <div className="max-w-xl">
      <h2 className="text-2xl font-bold">This page is for students</h2>
      <p className="mt-2 text-lg">
        {staff === "school"
          ? "You can see your students on your dashboard."
          : tutor
            ? "You can see how much students use the tutor, but not what they ask it."
            : staff === "mentor"
              ? "You can see your students’ study plans and calendars on your dashboard."
              : "You can see students on the admin pages."}
      </p>
      {staff === "admin" ? (
        <Link
          to="/admin"
          search={{ section: tutor ? "tutor" : "students" }}
          className={buttonClass("cta", "mt-6")}
        >
          {tutor ? `See ${site.tutorUseLabel}` : "See students"}
        </Link>
      ) : (
        <Link
          to="/dashboard"
          search={staff === "mentor" ? { section } : {}}
          className={buttonClass("cta", "mt-6")}
        >
          {staff === "school"
            ? "Open your dashboard"
            : tutor
              ? `See ${site.tutorUseLabel}`
              : "See my students’ plans"}
        </Link>
      )}
    </div>
  );
}

export function Loading({ children = "Loading" }: { children?: string }) {
  return (
    <p role="status" className="py-16 text-center text-lg text-muted-foreground">
      {children}…
    </p>
  );
}

export function ScoreBar({
  label,
  value,
  detail,
}: {
  label: string;
  value: number;
  detail?: string;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 font-medium">{label}</span>
        <span className="shrink-0 font-display text-lg font-bold">
          {value}%
          {detail ? (
            <span className="ml-2 font-sans text-sm font-medium text-muted-foreground">
              {detail}
            </span>
          ) : null}
        </span>
      </div>
      <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
        <div className="h-full rounded-full bg-primary" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}
