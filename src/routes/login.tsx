import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { z } from "zod";

import { GoogleButton } from "@/components/account/GoogleButton";
import { Field, FormError } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { JoinOrLogIn } from "@/components/account/JoinOrLogIn";
import { AuthLayout } from "@/components/account/AuthLayout";
import { supabase } from "@/integrations/supabase/client";
import { enterAs } from "@/lib/account/kind";
import { friendly } from "@/lib/account/details";
import { site } from "@/lib/site";

const title = `Log in | ${site.name}`;
const description = `Log in to your ${site.name} account.`;

export const Route = createFileRoute("/login")({
  validateSearch: z.object({
    as: z.enum(["mentor", "school", "admin"]).optional().catch(undefined),
    /** Goes on to the mentor application, with any type of account. */
    apply: z.literal(true).optional().catch(undefined),
  }),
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

const tabs = [
  { label: "Student", search: {} },
  { label: "Mentor", search: { as: "mentor" } },
  { label: "Admin", search: { as: "school" } },
] as const;

const linkClass = "font-semibold text-primary underline underline-offset-4";

function LoginPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  // One log in for everyone who runs something: a school, an organisation or this site.
  const kind = search.as === "admin" ? "school" : (search.as ?? "student");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    const result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (result.error) {
      setBusy(false);
      return setError(friendly(result.error));
    }
    const entry = await enterAs(search.apply ? undefined : kind);
    setBusy(false);
    if (entry.error !== undefined) return setError(entry.error);
    return navigate({ to: search.apply ? "/become-a-mentor" : entry.to });
  };

  return (
    <AuthLayout
      above={search.apply ? null : <JoinOrLogIn page="login" kind={kind} />}
      title={site.loginLabel}
      {...(search.apply
        ? { intro: "Log in with the account you already have, then fill in the application." }
        : {})}
    >
      <nav
        aria-label="Type of account"
        hidden={search.apply === true}
        className="mb-6 flex flex-wrap gap-2 [&[hidden]]:hidden"
      >
        {tabs.map((tab) => {
          const current = ("as" in tab.search ? tab.search.as : "student") === kind;
          return (
            <Link
              key={tab.label}
              to="/login"
              search={tab.search}
              activeProps={{}}
              activeOptions={{ exact: true, includeSearch: true }}
              aria-current={current ? "page" : undefined}
              onClick={() => setError("")}
              className={`inline-flex min-h-11 items-center rounded-full border-2 px-5 font-semibold ${
                current ? "border-deep bg-deep text-deep-foreground" : "hover:bg-secondary"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
      {kind === "school" && !search.apply ? (
        <p className="mb-6 max-w-md">
          For the admins of a school or organisation, and for {site.name} administrators.
        </p>
      ) : null}
      <form method="post" className="grid max-w-md gap-6" onSubmit={(event) => void submit(event)}>
        <GoogleButton kind={kind} apply={search.apply === true} />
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
            search={search.apply ? { as: "mentor" } : kind === "student" ? {} : { as: kind }}
            className={linkClass}
          >
            {search.apply
              ? "Create an account"
              : kind === "school"
                ? "Set up a school or organisation"
                : `Create a ${kind} account`}
          </Link>
        </p>
        <p className="text-muted-foreground">
          Each email works for one type of account. Admins can be mentors too.
        </p>
      </form>
    </AuthLayout>
  );
}
