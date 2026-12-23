import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Door } from "@/components/site/Door";
import { Wordmark } from "@/components/site/Logo";
import { SiteFooter } from "@/components/site/SiteFooter";
import { site } from "@/lib/site";

export function AuthLayout({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b bg-background">
        <div className="mx-auto flex min-h-20 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" aria-label={`${site.name} home`}>
            <Wordmark />
          </Link>
          <Link to="/" className="font-semibold underline underline-offset-4">
            Back to home
          </Link>
        </div>
      </header>
      <main className="flex-1 bg-tint">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-10 sm:px-6 md:py-16 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
          <aside className="hidden lg:block">
            <Door when="load" className="aspect-[4/5]">
              <div className="flex h-full flex-col items-center justify-center gap-6 bg-primary px-[18%] text-center text-primary-foreground">
                <span className="font-display text-4xl font-bold">
                  A door to your next chapter.
                </span>
                <p className="text-lg">
                  Your subjects, your goals, your journey. Take the next step with us.
                </p>
              </div>
            </Door>
            <p className="mt-6 text-muted-foreground">{site.independence}</p>
          </aside>
          <section className="min-w-0 rounded-3xl border bg-card p-5 sm:p-9">
            <h1 className="text-4xl font-bold">{title}</h1>
            {intro ? <div className="mt-4 text-lg text-muted-foreground">{intro}</div> : null}
            <div className="mt-8">{children}</div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
