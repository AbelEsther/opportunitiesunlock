import { Link, useRouterState } from "@tanstack/react-router";
import { Download } from "lucide-react";

import { useInstall, useIsInstalled } from "@/lib/app/use-app";
import { site } from "@/lib/site";

const buttonStyle =
  "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-cta px-4 font-semibold text-cta-foreground hover:bg-cta-hover";

/**
 * A slim bar at the very top. The button opens the browser's own install box where there is one,
 * and otherwise the page of steps, because iPhones do not let a website open that box.
 */
export function InstallBar() {
  const install = useInstall();
  const installed = useIsInstalled();
  const here = useRouterState({ select: ({ location }) => location.pathname });
  if (installed || here === "/install") return null;
  const inside = (
    <>
      <Download className="size-5" aria-hidden="true" />
      {site.installLabel}
    </>
  );
  return (
    <aside
      aria-label={site.installLabel}
      className="on-colour bg-deep text-deep-foreground print:hidden [@media(display-mode:standalone)]:hidden"
    >
      <div className="mx-auto flex max-w-[84rem] flex-wrap items-center justify-between gap-x-4 px-4 py-1.5 sm:px-6">
        <p className="font-medium max-sm:text-sm">Study on your phone</p>
        {install ? (
          <button type="button" className={buttonStyle} onClick={() => void install()}>
            {inside}
          </button>
        ) : (
          <Link to="/install" className={buttonStyle}>
            {inside}
          </Link>
        )}
      </div>
    </aside>
  );
}
