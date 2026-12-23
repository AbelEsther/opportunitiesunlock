import { Check, Circle } from "lucide-react";
import { useId, useState } from "react";

import { PASSWORD_MAX, passwordRules } from "@/lib/account/password";
import { cn } from "@/lib/utils";

import { Field } from "./fields";

/** A new password typed twice, with the rules ticked off as the person types. */
export function NewPassword({
  label,
  hint,
  email,
  password,
  again,
  onPassword,
  onAgain,
}: {
  label: string;
  hint?: string;
  email: string;
  password: string;
  again: string;
  onPassword: (value: string) => void;
  onAgain: (value: string) => void;
}) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const shared = {
    type: shown ? "text" : "password",
    autoComplete: "new-password",
    autoCapitalize: "none",
    autoCorrect: "off",
    spellCheck: false,
    maxLength: PASSWORD_MAX,
    required: true,
  };
  const same = password === again;
  return (
    <div className="grid gap-6">
      <div>
        <Field
          label={label}
          {...(hint ? { hint } : {})}
          {...shared}
          aria-describedby={`${id}-rules`}
          value={password}
          onChange={(event) => onPassword(event.target.value)}
        />
        <div id={`${id}-rules`} className="mt-3 rounded-2xl bg-tint px-5 py-4">
          <p className="font-semibold">A strong password has:</p>
          <ul className="mt-2 grid gap-1.5">
            {passwordRules(password, email).map(({ text, met }) => (
              <li key={text} className="flex items-start gap-2">
                {met ? (
                  <Check className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                ) : (
                  <Circle
                    className="mt-0.5 size-5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
                <span className={cn(met && "font-semibold")}>
                  {text}
                  {met ? <span className="sr-only"> (done)</span> : null}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div>
        <Field
          label="Confirm password"
          {...shared}
          aria-describedby={`${id}-same`}
          value={again}
          onChange={(event) => onAgain(event.target.value)}
        />
        <p id={`${id}-same`} role="status" className="mt-2 font-semibold empty:hidden">
          {/* Quiet while the person is still typing the same thing. */}
          {!again ? (
            ""
          ) : same ? (
            "The passwords match."
          ) : password.startsWith(again) ? (
            ""
          ) : (
            <span className="text-destructive">The passwords are not the same.</span>
          )}
        </p>
      </div>
      <label className="flex min-h-11 items-center gap-3 font-semibold">
        <input
          type="checkbox"
          className="size-5 accent-primary"
          checked={shown}
          onChange={(event) => setShown(event.target.checked)}
        />
        Show my password
      </label>
    </div>
  );
}
