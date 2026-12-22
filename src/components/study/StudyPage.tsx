import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Logo } from "@/components/site/Logo";
import { SiteFooter } from "@/components/site/SiteFooter";
import { site } from "@/lib/site";
import { useIsSaved } from "@/lib/study/store";

const linkClass =
  "inline-flex min-h-11 items-center rounded-full px-3 font-semibold hover:bg-secondary sm:px-5";
const activeProps = { className: "bg-deep text-deep-foreground hover:bg-deep" };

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
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
          <Link to="/" className="shrink-0 rounded-md" aria-label={`${site.shortName} home`}>
            <Logo eager className="h-11 sm:h-14" />
          </Link>
          <nav aria-label="Study" className="flex sm:gap-1">
            <Link to="/practice" className={linkClass} activeProps={activeProps}>
              {site.practiceLabel}
            </Link>
            <Link to="/study-plan" className={linkClass} activeProps={activeProps}>
              {site.planLabel}
            </Link>
          </nav>
        </div>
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
