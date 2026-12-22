import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

import { site } from "@/lib/site";

import { buttonClass } from "./buttons";
import { Wordmark } from "./Logo";
import { SiteFooter } from "./SiteFooter";

/** A plain holding page for parts of the site that are not built yet. */
export function PlaceholderPage({
  title,
  message,
  children,
}: {
  title: string;
  message: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-20 max-w-6xl items-center px-4 sm:px-6">
          <Link
            to="/"
            className="rounded-md"
            aria-label={`${site.name} ${site.byline.toLowerCase()}, home`}
          >
            <Wordmark />
          </Link>
        </div>
      </header>
      <main className="flex-1 bg-tint">
        <div className="mx-auto max-w-2xl px-4 py-20 sm:px-6 md:py-28">
          <h1 className="text-4xl font-bold md:text-5xl">{title}</h1>
          <p className="mt-5 text-lg text-muted-foreground">{message}</p>
          {children}
          <Link to="/" className={buttonClass("outline", "mt-8")}>
            <ArrowLeft className="size-5" aria-hidden="true" />
            Back to home
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
