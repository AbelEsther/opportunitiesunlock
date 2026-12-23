import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { FormError } from "@/components/account/fields";
import { NewPassword } from "@/components/account/NewPassword";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { AuthLayout } from "@/components/account/AuthLayout";
import { supabase } from "@/integrations/supabase/client";
import { friendly } from "@/lib/account/details";
import { passwordProblem } from "@/lib/account/password";
import { useRecoverySession } from "@/lib/account/session";
import { useAccount } from "@/lib/account/use-account";
import { site } from "@/lib/site";

const title = `Choose a new password | ${site.name}`;
const description = "Choose a new password for your account.";

export const Route = createFileRoute("/reset-password")({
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
  component: ResetPassword,
});

function ResetPassword() {
  const account = useAccount();
  const recovery = useRecoverySession();
  const navigate = useNavigate();
  const email = "email" in account ? account.email : "";
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (!recovery) return setError("Open a password reset link from your email first.");
    const weak = passwordProblem(password, again, email);
    if (weak) return setError(weak);
    setBusy(true);
    const result = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (result.error) return setError(friendly(result.error));
    return navigate({ to: "/dashboard", replace: true });
  };

  return (
    <AuthLayout title="Choose a new password">
      {account.status === "loading" || recovery === undefined ? (
        <Loading />
      ) : account.status === "signed-out" || !recovery ? (
        <div>
          <p className="text-lg">This link has expired or has already been used.</p>
          <Link to="/forgot-password" className={buttonClass("cta", "mt-6")}>
            Get a new link
          </Link>
        </div>
      ) : (
        <form
          method="post"
          className="grid max-w-md gap-6"
          onSubmit={(event) => void submit(event)}
        >
          <NewPassword
            label="New password"
            email={email}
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
            {busy ? "Saving…" : "Save my new password"}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
