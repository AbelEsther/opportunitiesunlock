import { Link } from "@tanstack/react-router";

import type { Kind } from "@/lib/account/kind";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

/** At the top of both pages, because the menu has one button for new and returning people. */
export function JoinOrLogIn({ page, kind }: { page: "join" | "login"; kind: Kind }) {
  const search = kind === "student" || kind === "admin" ? {} : { as: kind };
  const tab = (current: boolean) =>
    cn(
      "inline-flex min-h-12 items-center justify-center rounded-full px-3 text-center text-lg font-semibold",
      current ? "bg-foreground text-background" : "hover:bg-secondary",
    );
  return (
    <nav
      aria-label="Join or log in"
      className="mb-8 grid max-w-md grid-cols-2 gap-1 rounded-[2rem] border-2 border-foreground p-1"
    >
      <Link
        to="/join"
        search={search}
        className={tab(page === "join")}
        aria-current={page === "join" ? "page" : undefined}
      >
        I’m new
      </Link>
      <Link
        to="/login"
        search={search}
        className={tab(page === "login")}
        aria-current={page === "login" ? "page" : undefined}
      >
        {site.loginLabel}
      </Link>
    </nav>
  );
}
