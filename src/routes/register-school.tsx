import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Field, FormError, SelectField } from "@/components/account/fields";
import { Tick } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { states } from "@/lib/account/details";
import { kindName } from "@/lib/account/kind";
import { registerSchool, schoolRoles, useAccountAction } from "@/lib/account/school";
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
      intro="Tell us about your school. We will call the school to check your details and agree a price before anything opens."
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
  const [role, setRole] = useState("");
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const get = (name: string) => String(form.get(name) ?? "");
    void run(() =>
      registerSchool({
        name: get("school"),
        town: get("town"),
        state: get("state"),
        contact_name: get("name"),
        contact_role: role,
        phone: get("phone"),
        address: get("address"),
        school_phone: get("school_phone"),
        website: get("website"),
        approval_number: get("approval"),
        declared: form.has("declared"),
      }),
    );
  };
  return (
    <form className="grid max-w-xl gap-6" onSubmit={submit}>
      <SelectField
        label="Your role at the school"
        required
        value={role}
        onChange={(event) => setRole(event.target.value)}
      >
        <option value="">Choose</option>
        {schoolRoles.map((name) => (
          <option key={name}>{name}</option>
        ))}
        <option value="teacher">Teacher</option>
        <option value="student">Student</option>
        <option value="other">Someone else</option>
      </SelectField>
      {role === "teacher" || role === "student" || role === "other" ? (
        <NotForYou role={role} />
      ) : (
        <SchoolFields busy={busy} error={error} />
      )}
    </form>
  );
}

/** For people who chose the wrong type of account. Nothing has been saved yet, so they can still change. */
function NotForYou({ role }: { role: "teacher" | "student" | "other" }) {
  return (
    <div role="status" className="rounded-2xl border-2 border-foreground px-5 py-5 text-lg">
      <p>
        <strong>
          Only an owner, principal, vice principal or administrator can register a school.
        </strong>{" "}
        {role === "teacher"
          ? "Teachers join as mentors, then link with their school."
          : role === "student"
            ? "Students have their own free account, and can link it with their school."
            : "Ask someone who runs the school to set up its account."}
      </p>
      {role === "other" ? null : (
        <Link
          to="/auth"
          search={role === "teacher" ? { as: "mentor", with: "school" } : { as: "student" }}
          className={buttonClass("cta", "mt-5")}
        >
          {role === "teacher" ? "Join as a teacher" : "Join as a student"}
        </Link>
      )}
    </div>
  );
}

function SchoolFields({ busy, error }: { busy: boolean; error: string }) {
  return (
    <>
      <Field name="school" label="School" required maxLength={120} autoComplete="organization" />
      <Field name="address" label="School address" required minLength={5} maxLength={200} />
      <Field name="town" label="Town" required maxLength={80} />
      <SelectField name="state" label="State" required defaultValue="">
        <option value="">Choose</option>
        {states.map((name) => (
          <option key={name}>{name}</option>
        ))}
      </SelectField>
      <Field
        name="school_phone"
        type="tel"
        label="School’s official phone number"
        hint="The number parents call, not your own. We will call the school to check that you work there."
        required
        maxLength={20}
      />
      <Field
        name="website"
        label="School’s website or social media page (optional)"
        maxLength={200}
      />
      <Field
        name="approval"
        label="Government approval or registration number (optional)"
        maxLength={60}
      />
      <Field name="name" label="Your name" required maxLength={100} autoComplete="name" />
      <Field
        name="phone"
        type="tel"
        label="Your phone number"
        hint="Only our administrators see this."
        required
        maxLength={20}
        autoComplete="tel"
      />
      <Tick
        name="declared"
        required
        label="I confirm that I am the owner, principal, vice principal or an administrator of this school, and I have permission to register it."
        hint="If this is not true, we will close the account."
      />
      <FormError>{error}</FormError>
      <button
        type="submit"
        disabled={busy}
        className={buttonClass("cta", "justify-self-start disabled:opacity-60")}
      >
        {busy ? "Saving…" : "Send my school’s details"}
      </button>
    </>
  );
}
