import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { z } from "zod";

import { Field, FormError } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { StudyPage } from "@/components/study/StudyPage";
import { supabase } from "@/integrations/supabase/client";
import { friendly } from "@/lib/account/details";
import { site } from "@/lib/site";

const title = "Log in | Opportunities Unlock JAMB Mentorship";
const description = "Log in to your Opportunities Unlock account.";

export const Route = createFileRoute("/login")({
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
  component: LoginPage,
});

const linkClass = "font-semibold text-primary underline underline-offset-4";

function LoginPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    const result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (result.error) return setError(friendly(result.error));
    return navigate({ to: search.as === "mentor" ? "/become-a-mentor" : "/account" });
  };

  return (
    <StudyPage title={site.loginLabel}>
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
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <FormError>{error}</FormError>
        <button type="submit" disabled={busy} className={buttonClass("cta", "disabled:opacity-60")}>
          {busy ? "Logging in…" : site.loginLabel}
        </button>
        <p>
          <Link to="/forgot-password" className={linkClass}>
            I forgot my password
          </Link>
        </p>
        <p>
          New here?{" "}
          <Link to="/join" search={search} className={linkClass}>
            {search.as === "mentor" ? "Create an account" : "Create a student account"}
          </Link>
        </p>
      </form>
    </StudyPage>
  );
}
