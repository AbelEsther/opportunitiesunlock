import { Link, useRouterState } from "@tanstack/react-router";

import { isMember } from "@/lib/account/messages";
import { useAccount } from "@/lib/account/use-account";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

/**
 * Contact in the menus. Someone who is logged in goes to their own Messages, beside their side menu, as the
 * owner asked. Visitors, and people whose account is unfinished or paused, get the Contact page.
 */
export function ContactLink({
  className,
  active,
  onClick,
}: {
  className: string;
  /** How it looks when that page is open. */
  active?: string | undefined;
  onClick?: () => void;
}) {
  const account = useAccount();
  const here = useRouterState({
    select: ({ location }) =>
      `${location.pathname}?${(location.search as { section?: string }).section ?? ""}`,
  });
  const click = onClick ? { onClick } : {};
  const admin = account.status === "new" && account.admin && !account.suspended;
  if (!admin && !isMember(account))
    return (
      <Link
        to="/contact"
        className={className}
        {...(active ? { activeProps: { className: active } } : {})}
        {...click}
      >
        {site.contactLabel}
      </Link>
    );
  const section = admin ? "inbox" : "messages";
  const to = admin ? "/admin" : "/dashboard";
  const open = here === `${to}?${section}`;
  return (
    <Link
      to={to}
      search={{ section } as never}
      activeProps={{}}
      activeOptions={{ exact: true, includeSearch: true }}
      aria-current={open ? "page" : undefined}
      className={cn(className, open && active)}
      {...click}
    >
      {site.contactLabel}
    </Link>
  );
}
