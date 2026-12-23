import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { z } from "zod";

import { GoogleButton } from "@/components/account/GoogleButton";
import { Field, FormError } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { AuthLayout } from "@/components/account/AuthLayout";
import { supabase } from "@/integrations/supabase/client";
import { credentialsSchema } from "@/lib/account/validation";
import { friendly } from "@/lib/account/details";
import { site } from "@/lib/site";

const title = `Join as a student | ${site.name}`;
const description = "Create a free student account to use the Study Tutor.";

export const Route = createFileRoute("/join")({
  validateSearch: z.object({ as: z.literal("mentor").optional().catch(undefined) }),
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
  component: JoinPage,
});

const linkClass = "font-semibold text-primary underline underline-offset-4";

function JoinPage() {
  const navigate = useNavigate();
  const mentor = Route.useSearch().as === "mentor";
  const next = mentor ? "/auth?as=mentor" : "/auth";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const parsed = credentialsSchema.safeParse({ email, password });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check your email and password.");
    setBusy(true);
    const { data, error: problem } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: `${window.location.origin}${next}` },
    });
    setBusy(false);
    if (problem) return setError(friendly(problem));
    if (data.session) return navigate({ to: mentor ? "/become-a-mentor" : "/dashboard" });
    return setSent(true);
  };

  if (sent) {
    return (
      <AuthLayout title="Check your email">
        <div className="grid max-w-xl gap-4 text-lg">
          <p>
            We sent a link to <strong className="break-words">{email.trim()}</strong>. Open it to
            confirm your email and {mentor ? "finish your application" : "finish your account"}.
          </p>
          <p>
            If it has not come in a few minutes, look in your spam folder. If you already have an
            account with this email,{" "}
            <Link to="/login" search={mentor ? { as: "mentor" } : {}} className={linkClass}>
              log in
            </Link>{" "}
            instead.
          </p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={mentor ? site.mentorLabel : site.studentLabel}
      intro={
        mentor
          ? "First, create an account. Then you can fill in your application."
          : "Joining is free. Confirm your email, then tell us your subjects and goals."
      }
    >
      <form method="post" className="grid max-w-md gap-6" onSubmit={(event) => void submit(event)}>
        <GoogleButton mentor={mentor} />
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          required
          maxLength={255}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Field
          label="Password"
          hint="At least 8 characters. Do not use your JAMB password."
          type="password"
          autoComplete="new-password"
          maxLength={128}
          minLength={8}
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <FormError>{error}</FormError>
        <p className="text-muted-foreground">
          By joining, you agree to our{" "}
          <Link to="/terms" className={linkClass}>
            Terms
          </Link>
          . Read how we use your information in{" "}
          <Link to="/privacy" className={linkClass}>
            Privacy
          </Link>
          .
        </p>
        <button type="submit" disabled={busy} className={buttonClass("cta", "disabled:opacity-60")}>
          {busy ? "Creating your account…" : "Create my account"}
        </button>
        <p>
          Have an account?{" "}
          <Link to="/login" search={mentor ? { as: "mentor" } : {}} className={linkClass}>
            {site.loginLabel}
          </Link>
        </p>
        <p>
          {mentor ? "Not a mentor? " : "Not a student? "}
          <Link to="/account" className={linkClass}>
            See every type of account
          </Link>
        </p>
        {mentor ? null : (
          <p>
            Not ready?{" "}
            <Link to="/get-started" className={linkClass}>
              Take the readiness test without an account
            </Link>
          </p>
        )}
      </form>
    </AuthLayout>
  );
}
