import type { ReactNode } from "react";

import { BackArrow } from "./BackArrow";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

/** A plain reading page, such as the privacy policy. */
export function TextPage({
  title,
  note,
  foot,
  wide = false,
  children,
}: {
  title: string;
  note?: string;
  /** Something across the whole width, below the text. */
  foot?: ReactNode;
  /** For a page with pictures and its own layout, not a page of plain text. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="main" className="flex-1">
        <div className="bg-tint">
          <div className="mx-auto max-w-6xl px-4 pb-12 pt-4 sm:px-6 md:pb-16 md:pt-6">
            <div className="mb-3">
              <BackArrow />
            </div>
            <h1 className="text-4xl font-bold md:text-5xl">{title}</h1>
            {note ? <p className="mt-4 text-muted-foreground">{note}</p> : null}
          </div>
        </div>
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16">
          {wide ? (
            children
          ) : (
            <div className="grid max-w-2xl gap-5 text-lg [&_a]:font-semibold [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-6 [&_h2]:text-2xl [&_h2]:font-bold first:[&_h2]:mt-0 [&_ul]:grid [&_ul]:list-disc [&_ul]:gap-2 [&_ul]:pl-6">
              {children}
            </div>
          )}
        </div>
        {foot}
      </main>
      <SiteFooter />
    </div>
  );
}
