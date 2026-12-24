import { useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import { Field, FormError } from "@/components/account/fields";
import { PersonFields, usePerson } from "@/components/account/PersonFields";
import { TwoFactorGate } from "@/components/account/TwoFactor";
import { buttonClass } from "@/components/site/buttons";
import { savePerson } from "@/lib/account/person";
import { saveAdminName } from "@/lib/account/picture";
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
  registers = false,
  children,
}: {
  title: string;
  button: string;
  action: string;
  /** A new administrator also gives the details every registration form asks for. */
  registers?: boolean;
  children: ReactNode;
}) {
  const queries = useQueryClient();
  const { busy, error, run } = useAccessChange();
  const access = useAdminAccess();
  const person = usePerson({ from: 18 });
  const [name, setName] = useState("");
  const [problem, setProblem] = useState("");
  const accept = async () => {
    setProblem("");
    if (registers) {
      const about = person.read();
      if (about.problem !== undefined) return setProblem(about.problem);
      if (name.includes("@")) return setProblem("Enter your name, not an email address.");
      try {
        await savePerson(about.person);
      } catch (caught) {
        return setProblem(friendly(caught as Error));
      }
    }
    if ((await run(action)) && registers) {
      // Their name can wait: they can add it on My details if this fails.
      await saveAdminName(name.trim()).catch(() => undefined);
      await queries.invalidateQueries({ queryKey: ["account", "picture"] });
    }
    return undefined;
  };
  return (
    <section className="mb-10 max-w-3xl rounded-2xl border-2 border-foreground px-6 py-6 text-lg">
      <h2 className="text-2xl font-bold">{title}</h2>
      <div className="mb-6 mt-2 grid gap-3">{children}</div>
      <TwoFactorGate
        ok={access.data?.two_factor_ok ?? false}
        why="First, protect this account. As well as your password, you will need a code from an app on your phone."
      >
        <form
          className="grid gap-6"
          onSubmit={(event) => {
            event.preventDefault();
            void accept();
          }}
        >
          {registers ? (
            <>
              <Field
                label="Your full name"
                required
                minLength={2}
                maxLength={60}
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              <PersonFields {...person} />
            </>
          ) : null}
          <FormError>{problem || error}</FormError>
          <button
            type="submit"
            disabled={busy}
            className={buttonClass("cta", "justify-self-start disabled:opacity-60")}
          >
            {busy ? "Saving…" : button}
          </button>
        </form>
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
        registers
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
