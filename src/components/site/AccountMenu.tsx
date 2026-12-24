import { Link } from "@tanstack/react-router";
import { CircleUser } from "lucide-react";

import { useAccount, type Account } from "@/lib/account/use-account";
import { useAdminAccess } from "@/lib/account/security";
import { useLogOut } from "@/lib/account/use-log-out";
import { site } from "@/lib/site";

import { cn } from "@/lib/utils";

import { buttonClass } from "./buttons";
import { DropMenu } from "./DropMenu";

const itemClass = "block w-full rounded-lg px-3 py-2.5 text-left font-medium hover:bg-secondary";

/** What to call this account, and its own pages. New accounts have not chosen a type yet. */
function pagesFor(account: Account) {
  if (account.status === "student") {
    return {
      name: "Student account",
      pages: [
        { to: "/dashboard", label: "Student dashboard" },
        { to: "/study-plan", label: "My study plan" },
        { to: "/my-progress", label: site.progressLabel },
      ],
    } as const;
  }
  if (account.status === "mentor") {
    return {
      name: "Mentor account",
      pages: [{ to: "/dashboard", label: "Mentor dashboard" }],
    } as const;
  }
  if (account.status === "school") {
    return {
      name: "School account",
      pages: [{ to: "/dashboard", label: "School dashboard" }],
    } as const;
  }
  if (account.status === "new" && account.admin) {
    return {
      name: "Administrator account",
      pages: [{ to: "/admin", label: "Admin dashboard" }],
    } as const;
  }
  return {
    name: account.status === "new" ? "Account not finished" : "Your account",
    pages: [
      {
        to: "/dashboard",
        label: account.status === "new" ? "Finish my account" : site.dashboardLabel,
      },
    ],
  } as const;
}

/** The list itself, for the drop-down and for the phone menu. Only for people who are logged in. */
export function AccountItems({
  onChoose,
  className = itemClass,
}: {
  onChoose: () => void;
  className?: string;
}) {
  const account = useAccount();
  const logOut = useLogOut();
  const owner = useAdminAccess("admin" in account && account.admin).data?.super === true;
  if (account.status === "loading") return <li className="px-3 py-2.5">Loading</li>;
  if (account.status === "signed-out") return null;
  const { name, pages } = pagesFor(account);
  return (
    <>
      <li className="mb-1 max-w-64 border-b px-3 pb-2 pt-1">
        <span className="block font-semibold">{name}</span>
        {"email" in account ? (
          <span className="block break-words text-sm text-muted-foreground">{account.email}</span>
        ) : null}
      </li>
      {pages.map((page) => (
        <li key={page.to}>
          <Link to={page.to} onClick={onChoose} className={className}>
            {page.label}
          </Link>
        </li>
      ))}
      {owner ? (
        <li>
          <Link to="/admin" search={{ section: "view" }} onClick={onChoose} className={className}>
            View as
          </Link>
        </li>
      ) : null}
      <li>
        {/* Students and mentors have these on their dashboard. */}
        {account.status === "student" || account.status === "mentor" ? (
          <Link
            to="/dashboard"
            search={{ section: account.status === "student" ? "profile" : "details" }}
            onClick={onChoose}
            className={className}
          >
            {account.status === "student" ? "Profile" : "My details"}
          </Link>
        ) : (
          <Link to="/settings" onClick={onChoose} className={className}>
            {site.settingsLabel}
          </Link>
        )}
      </li>
      <li className="mt-1 border-t pt-1">
        <button
          type="button"
          className={className}
          onClick={() => {
            onChoose();
            void logOut();
          }}
        >
          {site.logoutLabel}
        </button>
      </li>
    </>
  );
}

/** One button for visitors. The page it opens lets them create an account or log in. */
export function JoinButton({ className }: { className?: string }) {
  return (
    <Link
      to="/join"
      className={buttonClass("cta", cn("min-h-11 whitespace-nowrap px-5", className))}
    >
      {site.joinLabel}
    </Link>
  );
}

export function AccountMenu({
  className,
  short,
}: {
  className: string;
  /** What a phone has room for. The front page’s header shows only the word on wider screens. */
  short: "icon" | "word";
}) {
  return (
    <DropMenu
      label={
        <>
          <CircleUser
            className={cn("mr-1 size-5 shrink-0", short === "icon" ? "sm:hidden" : "max-sm:hidden")}
            aria-hidden="true"
          />
          <span className={short === "icon" ? "max-sm:sr-only" : undefined}>
            {site.accountLabel}
          </span>
        </>
      }
      className={className}
    >
      {(close) => <AccountItems onChoose={close} />}
    </DropMenu>
  );
}
