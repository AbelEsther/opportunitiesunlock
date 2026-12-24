import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { useSessionUser } from "@/lib/account/session";
import { site } from "@/lib/site";

/** The Game room is only for people who are logged in. This also works offline, from the login kept on the device. */
export function NeedsLogin({ children }: { children: ReactNode }) {
  const user = useSessionUser();
  if (user === undefined) return <Loading />;
  if (user) return children;
  return (
    <div className="max-w-2xl text-lg">
      <h2 className="text-2xl font-bold">Log in to play</h2>
      <p className="mt-2">
        The Game room is for people with an account. A student account is free, and your best scores
        are saved.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/login" className={buttonClass("cta")}>
          {site.loginLabel}
        </Link>
        <Link to="/join" className={buttonClass("outline")}>
          {site.joinLabel}
        </Link>
      </div>
    </div>
  );
}
