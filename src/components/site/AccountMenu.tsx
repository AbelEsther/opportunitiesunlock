import { Link } from "@tanstack/react-router";
import { CircleUser } from "lucide-react";

import { useAccount, type Account } from "@/lib/account/use-account";
import { useLogOut } from "@/lib/account/use-log-out";
import { site } from "@/lib/site";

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
      pages: [
        { to: "/admin", label: "Admin dashboard" },
        { to: "/study-tutor", label: site.tutorLabel },
      ],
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

/** The list itself, for the drop-down and for the phone menu. */
export function AccountItems({
  onChoose,
  className = itemClass,
}: {
  onChoose: () => void;
  className?: string;
}) {
  const account = useAccount();
  const logOut = useLogOut();
  if (account.status === "loading") return <li className="px-3 py-2.5">Loading</li>;
  if (account.status === "signed-out") {
    return (
      <>
        {(["student", "mentor", "school"] as const).map((kind) => (
          <li key={kind}>
            <Link
              to="/login"
              search={kind === "student" ? {} : { as: kind }}
              onClick={onChoose}
              className={className}
            >
              {`${kind.charAt(0).toUpperCase()}${kind.slice(1)} log in`}
            </Link>
          </li>
        ))}
        <li>
          <Link to="/login" search={{ as: "admin" }} onClick={onChoose} className={className}>
            Administrator log in
          </Link>
        </li>
        <li className="mt-1 border-t pt-1">
          <Link to="/account" onClick={onChoose} className={className}>
            Create an account
          </Link>
        </li>
      </>
    );
  }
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
      <li>
        <Link to="/settings" onClick={onChoose} className={className}>
          {site.settingsLabel}
        </Link>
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

export function AccountMenu({
  className,
  icon = true,
}: {
  className: string;
  /** Left out where the header has no room for it. */
  icon?: boolean;
}) {
  return (
    <DropMenu
      label={
        <>
          {icon ? <CircleUser className="mr-1 size-5 shrink-0" aria-hidden="true" /> : null}
          {site.accountLabel}
        </>
      }
      className={className}
    >
      {(close) => <AccountItems onChoose={close} />}
    </DropMenu>
  );
}
