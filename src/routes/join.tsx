import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Field, FormError } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { StudyPage } from "@/components/study/StudyPage";
import { supabase } from "@/integrations/supabase/client";
import { friendly } from "@/lib/account/details";
import { site } from "@/lib/site";

const title = "Join as a student | Opportunities Unlock JAMB Mentorship";
const description = "Create a free student account to use the Study Tutor.";

export const Route = createFileRoute("/join")({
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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (password.length < 8) return setError("Use at least 8 characters for your password.");
    setBusy(true);
    const { data, error: problem } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: `${window.location.origin}/account` },
    });
    setBusy(false);
    if (problem) return setError(friendly(problem));
    if (data.session) return window.location.assign("/account");
    return setSent(true);
  };

  if (sent) {
    return (
      <StudyPage title="Check your email">
        <div className="grid max-w-xl gap-4 text-lg">
          <p>
            We sent a link to <strong className="break-words">{email.trim()}</strong>. Open it to
            confirm your email and finish your account.
          </p>
          <p>
            If it has not come in a few minutes, look in your spam folder. If you already have an
            account with this email,{" "}
            <Link to="/login" className={linkClass}>
              log in
            </Link>{" "}
            instead.
          </p>
        </div>
      </StudyPage>
    );
  }

  return (
    <StudyPage
      title={site.studentLabel}
      intro="Create an account to use the Study Tutor. Practice and the study plan work without one."
    >
      <form method="post" className="grid max-w-md gap-6" onSubmit={(event) => void submit(event)}>
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Field
          label="Password"
          hint="At least 8 characters. Do not use your JAMB password."
          type="password"
          autoComplete="new-password"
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
          <Link to="/login" className={linkClass}>
            {site.loginLabel}
          </Link>
        </p>
        <p>
          Not ready?{" "}
          <Link to="/get-started" className={linkClass}>
            Take the readiness test without an account
          </Link>
        </p>
      </form>
    </StudyPage>
  );
}
