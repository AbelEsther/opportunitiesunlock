import { useState, type ReactNode } from "react";

import { FormError } from "@/components/account/fields";
import { TwoFactorGate } from "@/components/account/TwoFactor";
import { buttonClass } from "@/components/site/buttons";
import { friendly } from "@/lib/account/details";
import { useAdminAccess, useRefreshEverything } from "@/lib/account/security";
import { site } from "@/lib/site";
import { call } from "@/lib/study/sync";

/** Runs one change to who may do what, then loads everything again. */
export function useAccessChange() {
  const refresh = useRefreshEverything();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (name: string, args?: Record<string, unknown>) => {
    setBusy(true);
    setError("");
    let done = true;
    try {
      await call<null>(name, args);
      await refresh();
    } catch (caught) {
      done = false;
      setError(friendly(caught as Error));
    }
    setBusy(false);
    return done;
  };
  return { busy, error, run };
}

function Offer({
  title,
  button,
  action,
  children,
}: {
  title: string;
  button: string;
  action: string;
  children: ReactNode;
}) {
  const { busy, error, run } = useAccessChange();
  const access = useAdminAccess();
  return (
    <section className="mb-10 max-w-3xl rounded-2xl border-2 border-foreground px-6 py-6 text-lg">
      <h2 className="text-2xl font-bold">{title}</h2>
      <div className="mb-6 mt-2 grid gap-3">{children}</div>
      <TwoFactorGate
        ok={access.data?.two_factor_ok ?? false}
        why="First, protect this account. As well as your password, you will need a code from an app on your phone."
      >
        <button
          type="button"
          disabled={busy}
          className={buttonClass("cta", "disabled:opacity-60")}
          onClick={() => void run(action)}
        >
          {busy ? "Saving…" : button}
        </button>
        <FormError>{error}</FormError>
      </TwoFactorGate>
    </section>
  );
}

/** For someone who may become the Super Admin or an administrator. Everyone else sees nothing. */
export function AdminOffers() {
  const { data: access } = useAdminAccess();
  if (!access) return null;
  if (access.can_claim)
    return access.other_type ? (
      <section className="mb-10 max-w-3xl rounded-2xl border-2 border-foreground px-6 py-6 text-lg">
        <h2 className="text-2xl font-bold">This email cannot be the Super Admin yet</h2>
        <p className="mt-2">
          {site.contactEmail} already has a student, mentor or school account, and each email has
          one type of account. Another administrator must delete that account first. Then join again
          with the same email.
        </p>
      </section>
    ) : (
      <Offer
        title="Become the Super Admin"
        button="Become the Super Admin"
        action="claim_super_admin"
      >
        <p>
          This account will control who can be an administrator, and will see everything that
          administrators do. There is only one Super Admin.
        </p>
        <p>From then on, every administrator must use two-factor authentication to log in.</p>
      </Offer>
    );
  if (access.offered)
    return (
      <Offer
        title="You have been asked to become the Super Admin"
        button="Accept"
        action="accept_ownership"
      >
        <p>
          You will control who can be an administrator. The Super Admin today becomes an ordinary
          administrator.
        </p>
      </Offer>
    );
  if (access.invited_by && !access.other_type)
    return (
      <Offer
        title="You are invited to be an administrator"
        button="Accept the invitation"
        action="accept_admin_invite"
      >
        <p className="break-words">
          {access.invited_by} invited you to help run {site.name}, and the Super Admin approved it.
        </p>
      </Offer>
    );
  if (access.invited_by)
    return (
      <p className="mb-10 max-w-3xl rounded-2xl border-2 border-foreground px-6 py-5 text-lg">
        You are invited to be an administrator, but this email has another type of account. Ask to
        be invited with a different email.
      </p>
    );
  return null;
}
