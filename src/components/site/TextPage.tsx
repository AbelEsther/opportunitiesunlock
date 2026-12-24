import type { ReactNode } from "react";

import { useSideMenu } from "@/components/account/use-side-menu";

import { PageFrame, PageHeader } from "./PageFrame";
import { SiteHeader } from "./SiteHeader";

/** A reading page, such as the privacy policy. Someone who is logged in keeps their side menu on some of them. */
export function TextPage({
  title,
  note,
  wide = false,
  children,
}: {
  title: string;
  note?: string;
  /** For a page with pictures and its own layout, not a page of plain text. */
  wide?: boolean;
  children: ReactNode;
}) {
  const menu = useSideMenu();
  return (
    <div className="flex min-h-screen flex-col">
      {menu ? <PageHeader /> : <SiteHeader />}
      <PageFrame menu={menu} title={title} intro={note}>
        {wide ? (
          children
        ) : (
          <div className="grid max-w-2xl gap-5 text-lg [&_a]:font-semibold [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-6 [&_h2]:text-2xl [&_h2]:font-bold first:[&_h2]:mt-0 [&_ul]:grid [&_ul]:list-disc [&_ul]:gap-2 [&_ul]:pl-6">
            {children}
          </div>
        )}
      </PageFrame>
    </div>
  );
}
