import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Field, FormError } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { AuthLayout } from "@/components/account/AuthLayout";
import { supabase } from "@/integrations/supabase/client";
import { friendly } from "@/lib/account/details";
import { site } from "@/lib/site";

const title = `Reset your password | ${site.name}`;
const description = "Get a link to choose a new password.";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ForgotPassword,
});

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    const result = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (result.error) return setError(friendly(result.error));
    return setSent(true);
  };

  return (
    <AuthLayout title="Reset your password">
      {sent ? (
        <p role="status" className="max-w-xl text-lg">
          If there is an account for <strong className="break-words">{email.trim()}</strong>, we
          have sent it a link to choose a new password. Look in your spam folder too.
        </p>
      ) : (
        <form
          method="post"
          className="grid max-w-md gap-6"
          onSubmit={(event) => void submit(event)}
        >
          <Field
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <FormError>{error}</FormError>
          <button
            type="submit"
            disabled={busy}
            className={buttonClass("cta", "disabled:opacity-60")}
          >
            {busy ? "Sending…" : "Send me a link"}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
