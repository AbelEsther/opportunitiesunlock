import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { AuthLayout } from "@/components/account/AuthLayout";
import { FormError } from "@/components/account/fields";
import { NewPassword } from "@/components/account/NewPassword";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { supabase } from "@/integrations/supabase/client";
import { friendly } from "@/lib/account/details";
import { passwordProblem } from "@/lib/account/password";
import { useInvited, useSessionUser } from "@/lib/account/session";
import { site } from "@/lib/site";

const title = `Your invitation | ${site.name}`;
const description = "Choose a password and accept your invitation.";

export const Route = createFileRoute("/welcome")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Welcome,
});

/** Where the link in an invitation email opens. They are logged in by then, but have no password yet. */
function Welcome() {
  const user = useSessionUser();
  const { invited, done } = useInvited();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const weak = passwordProblem(password, again, user?.email ?? "");
    if (weak) return setError(weak);
    setBusy(true);
    setError("");
    const result = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (result.error) return setError(friendly(result.error));
    done();
    // Their invitation is the first thing the dashboard shows.
    return navigate({ to: "/dashboard", replace: true });
  };

  return (
    <AuthLayout title="Welcome">
      {user === undefined || invited === undefined ? (
        <Loading />
      ) : user && invited ? (
        <form
          method="post"
          className="grid max-w-md gap-6"
          onSubmit={(event) => void submit(event)}
        >
          <p className="text-lg">
            You have been invited to {site.name}. Choose a password for{" "}
            <strong className="break-all">{user.email}</strong>. Then you can read the invitation
            and accept it.
          </p>
          <NewPassword
            label="Password"
            email={user.email}
            password={password}
            again={again}
            onPassword={(value) => {
              setError("");
              setPassword(value);
            }}
            onAgain={(value) => {
              setError("");
              setAgain(value);
            }}
          />
          <FormError>{error}</FormError>
          <button
            type="submit"
            disabled={busy}
            className={buttonClass("cta", "disabled:opacity-60")}
          >
            {busy ? "Saving…" : "Save and go on"}
          </button>
        </form>
      ) : user ? (
        <div>
          <p className="text-lg">You are logged in already.</p>
          <Link to="/dashboard" className={buttonClass("cta", "mt-6")}>
            Open your dashboard
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 text-lg">
          <p>This link has run out or has been used already.</p>
          <p>
            If you chose a password, log in. If not, choose one with “Reset your password”, or ask
            the person who invited you to send the email again.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/login" className={buttonClass("cta")}>
              {site.loginLabel}
            </Link>
            <Link to="/forgot-password" className={buttonClass("outline")}>
              Reset your password
            </Link>
          </div>
        </div>
      )}
    </AuthLayout>
  );
}
