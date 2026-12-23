import { createFileRoute, Link } from "@tanstack/react-router";
import { type FormEvent } from "react";

import { Field, FormError, SelectField } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { supabase } from "@/integrations/supabase/client";
import { states } from "@/lib/account/details";
import { kindName } from "@/lib/account/kind";
import { useAccountAction } from "@/lib/account/school";
import { useAccount } from "@/lib/account/use-account";
import { site } from "@/lib/site";

const title = `Your school | ${site.name}`;
const description = "Tell us about your school to set up its account.";

export const Route = createFileRoute("/register-school")({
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
  component: RegisterSchool,
});

function RegisterSchool() {
  return (
    <StudyPage
      title={site.schoolLabel}
      intro="Tell us about your school. We will contact you to agree a price before anything opens."
    >
      <Body />
    </StudyPage>
  );
}

function Body() {
  const account = useAccount();
  if (account.status === "loading") return <Loading />;
  if (account.status === "unreachable") {
    return (
      <div>
        <p className="text-lg">We could not load your account. Check your connection.</p>
        <button type="button" className={buttonClass("cta", "mt-6")} onClick={account.retry}>
          Try again
        </button>
      </div>
    );
  }
  if (account.status === "signed-out") {
    return (
      <div>
        <p className="max-w-2xl text-lg">You need a school account first. It takes a minute.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/join" search={{ as: "school" }} className={buttonClass("cta")}>
            Create an account
          </Link>
          <Link to="/login" search={{ as: "school" }} className={buttonClass("outline")}>
            {site.loginLabel}
          </Link>
        </div>
      </div>
    );
  }
  if (account.status === "school") {
    return (
      <div>
        <p className="text-lg">We have your school’s details.</p>
        <Link to="/dashboard" className={buttonClass("cta", "mt-6")}>
          {site.dashboardLabel}
        </Link>
      </div>
    );
  }
  if (account.status !== "new" || account.admin) {
    const kind = account.status === "new" ? "admin" : account.status;
    return (
      <p className="max-w-2xl text-lg">
        This email has {kind === "admin" ? "an" : "a"} {kindName[kind]} account. To set up a school,
        log out and create an account with a different email.
      </p>
    );
  }
  return <Form />;
}

function Form() {
  const { busy, error, run } = useAccountAction();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const get = (name: string) => String(form.get(name) ?? "");
    void run(() =>
      supabase.rpc("register_school", {
        p_name: get("school"),
        p_town: get("town"),
        p_state: get("state"),
        p_contact_name: get("name"),
        p_contact_role: get("role"),
        p_phone: get("phone"),
      }),
    );
  };
  return (
    <form className="grid max-w-xl gap-6" onSubmit={submit}>
      <Field name="school" label="School" required maxLength={120} autoComplete="organization" />
      <Field name="town" label="Town" required maxLength={80} />
      <SelectField name="state" label="State" required defaultValue="">
        <option value="">Choose</option>
        {states.map((name) => (
          <option key={name}>{name}</option>
        ))}
      </SelectField>
      <Field name="name" label="Your name" required maxLength={100} autoComplete="name" />
      <Field
        name="role"
        label="Your role at the school"
        required
        maxLength={80}
        autoComplete="organization-title"
      />
      <Field
        name="phone"
        type="tel"
        label="Phone number"
        hint="Only our administrators see this."
        required
        maxLength={20}
        autoComplete="tel"
      />
      <FormError>{error}</FormError>
      <button
        type="submit"
        disabled={busy}
        className={buttonClass("cta", "justify-self-start disabled:opacity-60")}
      >
        {busy ? "Saving…" : "Send my school’s details"}
      </button>
    </form>
  );
}
