import { MessageUs } from "@/components/account/MessageUs";
import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactNode } from "react";

import { Confirm } from "@/components/live/Confirm";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { twoFactor, useRefreshEverything } from "@/lib/account/security";
import { wat } from "@/lib/live/time";
import { site } from "@/lib/site";

import { Field, FormError } from "./fields";

const DEVICES = ["account", "two-factor"];
const useDevices = () =>
  useQuery({ queryKey: DEVICES, retry: 1, queryFn: () => twoFactor.devices() });

const problem = (error: unknown) => {
  const message = error instanceof Error ? error.message : "";
  if (/invalid|expired|code/i.test(message))
    return "That code is not right. Wait for the next one in your app, then try again.";
  if (/disabled|not enabled/i.test(message))
    return "Two-factor is switched off in the login settings. Ask Lovable to turn on TOTP two-factor in Cloud authentication.";
  return "That did not work. Check your connection and try again.";
};

function CodeForm({ button, onCode }: { button: string; onCode: (code: string) => Promise<void> }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const digits = code.replace(/\D/g, "");
    if (digits.length !== 6) return setError("Enter the 6 numbers from your app.");
    setBusy(true);
    setError("");
    try {
      await onCode(digits);
    } catch (caught) {
      setError(problem(caught));
      setCode("");
    }
    return setBusy(false);
  };
  return (
    <form className="grid max-w-xs gap-4" onSubmit={(event) => void submit(event)}>
      <Field
        label="6-number code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        required
        value={code}
        onChange={(event) => setCode(event.target.value)}
      />
      <FormError>{error}</FormError>
      <button
        type="submit"
        disabled={busy}
        className={buttonClass("cta", "justify-self-start disabled:opacity-60")}
      >
        {busy ? "Checking…" : button}
      </button>
    </form>
  );
}

/** Adds one phone, or another as a spare. */
function AddPhone({ label, onDone }: { label: string; onDone: () => Promise<unknown> }) {
  const [phone, setPhone] = useState<Awaited<ReturnType<typeof twoFactor.start>>>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const start = async () => {
    setBusy(true);
    setError("");
    try {
      setPhone(await twoFactor.start());
    } catch (caught) {
      setError(problem(caught));
    }
    setBusy(false);
  };
  if (!phone)
    return (
      <div className="grid gap-3">
        <button
          type="button"
          disabled={busy}
          className={buttonClass("cta", "justify-self-start disabled:opacity-60")}
          onClick={() => void start()}
        >
          {busy ? "Starting…" : label}
        </button>
        <FormError>{error}</FormError>
      </div>
    );
  return (
    <ol className="grid list-decimal gap-6 pl-6">
      <li>
        Install an authenticator app on your phone, such as Google Authenticator or Microsoft
        Authenticator.
      </li>
      <li>
        In the app, add an account and scan this picture.
        <img
          src={phone.picture}
          alt="QR code to scan with your authenticator app"
          className="mt-3 size-52 rounded-xl border bg-white p-2"
        />
        <span className="mt-3 block">
          Can’t scan it? Type this key into the app instead:{" "}
          <strong className="break-all font-mono">{phone.secret}</strong>
        </span>
        <span className="mt-1 block text-muted-foreground">
          Do not share the picture or the key.
        </span>
      </li>
      <li>
        <span className="mb-3 block">Type the code that the app shows.</span>
        <CodeForm
          button="Turn on two-factor"
          onCode={async (code) => {
            await twoFactor.check(phone.id, code);
            await onDone();
          }}
        />
      </li>
    </ol>
  );
}

/** Shows its children only once this login has passed two-factor. The database checks the same thing. */
export function TwoFactorGate({
  ok,
  why,
  children,
}: {
  ok: boolean;
  why: string;
  children: ReactNode;
}) {
  const devices = useDevices();
  const refresh = useRefreshEverything();
  if (ok) return <>{children}</>;
  if (devices.isError)
    return (
      <div>
        <p className="text-lg">We could not check your account. Check your connection.</p>
        <button
          type="button"
          className={buttonClass("cta", "mt-6")}
          onClick={() => void devices.refetch()}
        >
          Try again
        </button>
      </div>
    );
  if (!devices.data) return <Loading />;
  const [first, ...others] = devices.data;
  return (
    <section aria-labelledby="two-factor" className="max-w-2xl text-lg">
      <h2 id="two-factor" className="text-3xl font-bold">
        {first ? "Enter your code" : "Set up two-factor authentication"}
      </h2>
      <p className="mb-6 mt-2">
        {first ? "Open the authenticator app on your phone and type the code it shows." : why}
      </p>
      {first ? (
        <CodeForm
          button="Go on"
          onCode={async (code) => {
            // With a spare phone, the code may come from either one.
            let last: unknown;
            for (const device of [first, ...others]) {
              try {
                await twoFactor.check(device.id, code);
                await refresh();
                return;
              } catch (caught) {
                last = caught;
              }
            }
            throw last;
          }}
        />
      ) : (
        <AddPhone label="Set it up" onDone={refresh} />
      )}
      {first ? (
        <p className="mt-6 text-base text-muted-foreground">
          Lost your phone? <MessageUs />, and the Super Admin can ask for your two-factor to be
          reset.
        </p>
      ) : null}
    </section>
  );
}

/** Under Administrators: the phones that can give codes. */
export function MyPhones() {
  const devices = useDevices();
  const refresh = useRefreshEverything();
  const [error, setError] = useState("");
  const list = devices.data ?? [];
  if (!list.length) return null;
  return (
    <section aria-labelledby="phones" className="max-w-2xl">
      <h3 id="phones" className="text-2xl font-bold">
        Your two-factor phones
      </h3>
      <p className="mt-2">
        Add a second phone or tablet now, so that you are not locked out if you lose one.
      </p>
      <ul className="my-5 divide-y border-y">
        {list.map(({ id, created_at }) => (
          <li key={id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            Added {wat(created_at)}
            {list.length > 1 ? (
              <Confirm
                label="Remove"
                title="Remove this phone?"
                text="Codes from this phone will stop working. Check that you still have the other one."
                yes="Remove it"
                onYes={() =>
                  void twoFactor.remove(id).then(refresh, (caught) => setError(problem(caught)))
                }
              />
            ) : null}
          </li>
        ))}
      </ul>
      <FormError>{error}</FormError>
      <AddPhone key={list.length} label="Add another phone" onDone={refresh} />
    </section>
  );
}
