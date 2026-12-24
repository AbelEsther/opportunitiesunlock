import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { z } from "zod";

import { GoogleButton } from "@/components/account/GoogleButton";
import { JoinOrLogIn } from "@/components/account/JoinOrLogIn";
import { NewPassword } from "@/components/account/NewPassword";
import { MentorTimeField } from "@/components/account/MentorTimeField";
import { mentorWith, WithSchool } from "@/components/account/WithSchool";
import { Field, FormError } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { AuthLayout } from "@/components/account/AuthLayout";
import { supabase } from "@/integrations/supabase/client";
import { mentorTimes } from "@/lib/account/mentor-time";
import { credentialsSchema } from "@/lib/account/validation";
import { friendly } from "@/lib/account/details";
import { passwordProblem } from "@/lib/account/password";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

const title = `Join | ${site.name}`;
const description =
  "Create a free student or mentor account, or set up an account for your school.";

export const Route = createFileRoute("/join")({
  validateSearch: z.object({
    as: z.enum(["mentor", "school"]).optional().catch(undefined),
    with: z.enum(mentorWith).optional().catch(undefined),
    time: z.enum(mentorTimes).optional().catch(undefined),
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
  component: JoinPage,
});

const types = [
  { kind: "student", label: "Student", price: "Free" },
  { kind: "mentor", label: "Mentor", price: "Free" },
  { kind: "school", label: "Admin", note: "School or organisation", price: "Not free" },
] as const;

const linkClass = "font-semibold text-primary underline underline-offset-4";

function JoinPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const kind = search.as ?? "student";
  const mentor = kind === "mentor";
  const loginSearch = kind === "student" ? {} : { as: kind };
  const school = mentor ? search.with : undefined;
  const time = mentor ? search.time : undefined;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  /** Kept in the address, so that the next form already has it, even when it opens from the email. */
  const remember = (answers: Pick<typeof search, "with" | "time">) =>
    void navigate({
      to: "/join",
      search: { as: "mentor", ...answers },
      replace: true,
      resetScroll: false,
    });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const parsed = credentialsSchema.safeParse({ email, password });
    if (!parsed.success)
      return setError(parsed.error.issues[0]?.message ?? "Check your email and password.");
    const weak = passwordProblem(password, again, email);
    if (weak) return setError(weak);
    setBusy(true);
    const { data, error: problem } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { joining_as: kind },
        emailRedirectTo: `${window.location.origin}/auth?as=${kind}${school ? `&with=${school}` : ""}${time ? `&time=${time}` : ""}`,
      },
    });
    setBusy(false);
    if (problem) return setError(friendly(problem));
    if (data.session) return navigate({ to: "/auth", search: { as: kind, with: school, time } });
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
            <Link to="/login" search={loginSearch} className={linkClass}>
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
      above={<JoinOrLogIn page="join" kind={kind} />}
      title={
        {
          student: "Student registration",
          mentor: "Mentor registration",
          school: "Admin registration",
        }[kind]
      }
      intro={
        {
          student: "Joining is free. Confirm your email, then tell us your subjects and goals.",
          mentor: "First, create an account. Then fill in the application, and we will review it.",
          school:
            "For the people who run a school or organisation, and anyone we invited to be an administrator. First, create an account. Then tell us about you.",
        }[kind]
      }
    >
      <nav aria-label="Type of account" className="mb-8">
        <p className="font-semibold">I am joining as a</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-3">
          {types.map((type) => (
            <li key={type.kind}>
              <Link
                to="/join"
                search={type.kind === "student" ? {} : { as: type.kind }}
                aria-current={type.kind === kind ? "page" : undefined}
                onClick={() => setError("")}
                className={cn(
                  "flex min-h-14 items-center justify-between gap-2 rounded-xl border-2 px-4 py-2 sm:flex-col sm:items-start sm:gap-0",
                  type.kind === kind
                    ? "border-deep bg-deep text-deep-foreground"
                    : "border-input hover:bg-secondary",
                )}
              >
                <span>
                  <span className="block text-lg font-bold">{type.label}</span>
                  {"note" in type ? (
                    <span className="block text-sm leading-snug">{type.note}</span>
                  ) : null}
                </span>
                <span className="shrink-0">{type.price}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {kind === "school" ? (
        <p className="mb-8 max-w-md rounded-2xl border-2 border-foreground px-5 py-4 text-lg">
          <strong>School accounts are not free.</strong> You can create one now, and we will contact
          you to agree a price. You pay nothing until then. If you run an organisation that wants to
          bring its own students, we will contact you to agree how we work together.
          <span className="mt-3 block">
            <strong>This is only for the people who run a school or organisation:</strong> an owner,
            principal, vice principal or administrator. We call the school to check. Teachers,
            choose Mentor. Students, choose Student.
          </span>
        </p>
      ) : null}
      {kind === "mentor" ? (
        <p className="mb-8 max-w-md rounded-2xl bg-tint px-5 py-4 text-lg">
          Already have an {site.name} account?{" "}
          <Link to="/login" search={{ apply: true }} className={linkClass}>
            Log in and apply with it
          </Link>
          . You do not need a second one.
        </p>
      ) : null}
      <form method="post" className="grid max-w-md gap-6" onSubmit={(event) => void submit(event)}>
        {mentor ? (
          <>
            <WithSchool chosen={school} onChange={(chosen) => remember({ with: chosen, time })} />
            <MentorTimeField
              chosen={school}
              value={time}
              onChange={(value) => remember({ with: school, time: value })}
            />
          </>
        ) : null}
        <GoogleButton kind={kind} school={school} time={time} />
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          required
          maxLength={255}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <NewPassword
          label="Password"
          hint="Do not use your JAMB password."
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
          Each email works for one type of account only. Have an account?{" "}
          <Link to="/login" search={loginSearch} className={linkClass}>
            {site.loginLabel}
          </Link>
        </p>
        <p>
          <Link to="/account" className={linkClass}>
            Compare the types of account
          </Link>
        </p>
        {kind !== "student" ? null : (
          <p>
            Not ready?{" "}
            <Link to="/practice" className={linkClass}>
              Practise without an account
            </Link>
          </p>
        )}
      </form>
    </AuthLayout>
  );
}
