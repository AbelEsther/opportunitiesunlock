import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { CircleUser } from "lucide-react";
import { useEffect, type ReactNode } from "react";

import { DropMenu } from "@/components/site/DropMenu";
import { Wordmark } from "@/components/site/Logo";
import { SiteFooter } from "@/components/site/SiteFooter";
import { offlineIsOld, saveForOffline } from "@/lib/app/offline";
import { useOnline } from "@/lib/app/use-app";
import { site, tutorLinks } from "@/lib/site";
import { useIsSaved, useStudy } from "@/lib/study/store";
import { cn } from "@/lib/utils";

const linkClass =
  "inline-flex min-h-11 items-center rounded-full px-3 font-semibold hover:bg-secondary sm:px-4";
/** Two rows of three on phones, or two in a row with large text. One line on wider screens. */
const navClass = cn(
  linkClass,
  "justify-center whitespace-nowrap px-1 text-[0.9375rem] sm:px-3 sm:text-base",
);
const activeProps = { className: "bg-deep text-deep-foreground hover:bg-deep" };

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
  const inTutor = useRouterState({
    select: ({ location }) => tutorLinks.some(({ to }) => location.pathname.startsWith(to)),
  });
  useFreshOfflineCopy(online);
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b bg-background print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 px-4 py-2 sm:px-6 lg:h-20 lg:flex-nowrap lg:py-0">
          <Link
            to="/"
            className="shrink-0 rounded-md"
            aria-label={`${site.name} ${site.byline.toLowerCase()}, home`}
          >
            <Wordmark />
          </Link>
          <Link
            to="/account"
            className={cn(linkClass, "gap-2 lg:order-last")}
            activeProps={activeProps}
          >
            <CircleUser className="size-5" aria-hidden="true" />
            Account
          </Link>
          <nav
            aria-label="Study"
            className="-mx-2 grid w-full grid-cols-[repeat(auto-fit,minmax(6.75rem,1fr))] py-1 sm:flex sm:justify-start lg:ml-auto lg:w-auto"
          >
            <Link to="/" className={navClass}>
              {site.homeLabel}
            </Link>
            <Link to="/practice" className={navClass} activeProps={activeProps}>
              {site.practiceLabel}
            </Link>
            <Link to="/quizzes" className={navClass} activeProps={activeProps}>
              {site.quizzesLabel}
            </Link>
            <Link to="/live-classes" className={navClass} activeProps={activeProps}>
              {site.classesLabel}
            </Link>
            <Link to="/study-plan" className={navClass} activeProps={activeProps}>
              {site.planLabel}
            </Link>
            <DropMenu
              right
              label={site.tutorLabel}
              links={tutorLinks}
              className={cn(navClass, "w-full", inTutor && activeProps.className)}
            />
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
      <main className="flex-1">
        <div className="bg-tint">
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 md:py-14">
            <h1 className="text-4xl font-bold md:text-5xl">{title}</h1>
            {intro ? (
              <div className="mt-4 max-w-2xl text-lg text-muted-foreground">{intro}</div>
            ) : null}
          </div>
        </div>
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 md:py-14">
          {saved ? null : (
            <p role="alert" className="mb-8 rounded-xl border-2 border-destructive px-4 py-3">
              This browser is not letting us save your work. You can carry on, but it will be lost
              when you close the page. Try leaving private browsing or freeing some space.
            </p>
          )}
          {children}
        </div>
      </main>
      <SiteFooter />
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
