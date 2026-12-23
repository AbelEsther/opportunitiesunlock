import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { z } from "zod";

import { GoogleButton } from "@/components/account/GoogleButton";
import { Field, FormError } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { AuthLayout } from "@/components/account/AuthLayout";
import { supabase } from "@/integrations/supabase/client";
import { friendly } from "@/lib/account/details";
import { site } from "@/lib/site";

const title = `Log in | ${site.name}`;
const description = `Log in to your ${site.name} account.`;

export const Route = createFileRoute("/login")({
  validateSearch: z.object({ as: z.enum(["mentor", "school"]).optional().catch(undefined) }),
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

const kinds = [
  { label: "Student", search: {} },
  { label: "Mentor", search: { as: "mentor" } },
  { label: "School", search: { as: "school" } },
] as const;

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
    return navigate({ to: "/dashboard" });
  };

  return (
    <AuthLayout title={site.loginLabel}>
      <nav aria-label="Type of account" className="mb-8 flex flex-wrap gap-2">
        {kinds.map((kind) => {
          const current = ("as" in kind.search ? kind.search.as : undefined) === search.as;
          return (
            <Link
              key={kind.label}
              to="/login"
              search={kind.search}
              aria-current={current ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border-2 px-5 font-semibold ${
                current ? "border-deep bg-deep text-deep-foreground" : "hover:bg-secondary"
              }`}
            >
              {kind.label}
            </Link>
          );
        })}
      </nav>
      {search.as === "school" ? <SchoolLogin /> : null}
      <form
        hidden={search.as === "school"}
        method="post"
        className={search.as === "school" ? undefined : "grid max-w-md gap-6"}
        onSubmit={(event) => void submit(event)}
      >
        <GoogleButton mentor={search.as === "mentor"} />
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
          <Link
            to="/join"
            search={search.as === "mentor" ? { as: "mentor" } : {}}
            className={linkClass}
          >
            {search.as === "mentor" ? "Create a mentor account" : "Create a student account"}
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}

/** Remove this, and show the form instead, once the database has school accounts. */
function SchoolLogin() {
  return (
    <div className="max-w-xl text-lg">
      <p>
        School log in is not open yet. We are setting up school accounts now, and we will tell your
        school when it can log in.
      </p>
      <p className="mt-3">Are you a teacher who mentors students? Choose Mentor above.</p>
      <Link to="/for-schools" className={buttonClass("cta", "mt-6")}>
        {site.schoolLabel}
      </Link>
    </div>
  );
}
