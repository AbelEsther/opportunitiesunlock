import { stateLabel } from "@/lib/account/places";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Field, FormError, SelectField } from "@/components/account/fields";
import { Tick } from "@/components/live/parts";
import { PersonFields, usePerson } from "@/components/account/PersonFields";
import { SchoolInvite, useSchoolInvite } from "@/components/account/SchoolAdmins";
import { AdminOffers } from "@/components/admin/AdminOffers";
import { withPerson } from "@/lib/account/person";
import { useAdminAccess } from "@/lib/account/security";
import { PictureField } from "@/components/account/ProfilePicture";
import { thenPicture } from "@/lib/account/picture";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { states } from "@/lib/account/details";
import { kindName } from "@/lib/account/kind";
import {
  registerSchool,
  organisationRoles,
  schoolRoles,
  type GroupKind,
  useAccountAction,
} from "@/lib/account/school";
import { useAccount } from "@/lib/account/use-account";
import { site } from "@/lib/site";

const title = `Admin registration | ${site.name}`;
const description =
  "For the people who run a school or organisation, and anyone invited to be an admin.";

export const Route = createFileRoute("/admin-registration")({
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
      title="Admin registration"
      intro="For the people who run a school or organisation. Tell us about you and about it. We will call to check your details, and agree how we work together before anything opens."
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
        <p className="max-w-2xl text-lg">You need an account first. It takes a minute.</p>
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
        <p className="text-lg">We have your details.</p>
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
  return <Register />;
}

/** Someone who was invited to be an admin has no school of their own to register. */
function Register() {
  const access = useAdminAccess();
  const invite = useSchoolInvite(true);
  if (access.isPending || invite.isPending) return <Loading />;
  if (access.data?.invited_by || access.data?.can_claim) return <AdminOffers />;
  return invite.data ? <SchoolInvite school={invite.data} /> : <Form />;
}

function Form() {
  const { busy, error, run } = useAccountAction();
  const [role, setRole] = useState("");
  const [kind, setKind] = useState<GroupKind>("school");
  const [logo, setLogo] = useState("");
  const person = usePerson({ from: 18 });
  const [problem, setProblem] = useState("");
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const about = person.read();
    if (about.problem !== undefined) return setProblem(about.problem);
    setProblem("");
    const form = new FormData(event.currentTarget);
    const get = (name: string) => String(form.get(name) ?? "");
    return void run(
      withPerson(
        about.person,
        thenPicture(logo, () =>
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
            kind,
          }),
        ),
      ),
    );
  };
  return (
    <form className="grid max-w-xl gap-6" onSubmit={submit}>
      <SelectField
        label="What are you setting up?"
        value={kind}
        onChange={(event) => {
          setKind(event.target.value === "organisation" ? "organisation" : "school");
          setRole("");
        }}
      >
        <option value="school">A school</option>
        <option value="organisation">An organisation that brings its own students</option>
      </SelectField>
      <SelectField
        label={`Your role at the ${kind}`}
        required
        value={role}
        onChange={(event) => setRole(event.target.value)}
      >
        <option value="">Choose</option>
        {(kind === "school" ? schoolRoles : organisationRoles).map((name) => (
          <option key={name}>{name}</option>
        ))}
        <option value="teacher">{kind === "school" ? "Teacher" : "Mentor or teacher"}</option>
        <option value="student">Student</option>
        <option value="other">Someone else</option>
      </SelectField>
      {role === "teacher" || role === "student" || role === "other" ? (
        <NotForYou role={role} kind={kind} />
      ) : (
        <SchoolFields
          kind={kind}
          busy={busy}
          error={problem || error}
          logo={logo}
          onLogo={setLogo}
          person={person}
        />
      )}
    </form>
  );
}

/** For people who chose the wrong type of account. Nothing has been saved yet, so they can still change. */
function NotForYou({ role, kind }: { role: "teacher" | "student" | "other"; kind: GroupKind }) {
  return (
    <div role="status" className="rounded-2xl border-2 border-foreground px-5 py-5 text-lg">
      <p>
        <strong>
          Only someone who runs {kind === "school" ? "a school" : "an organisation"} can register
          it.
        </strong>{" "}
        {role === "teacher"
          ? `Teachers join as mentors, then link with their ${kind}.`
          : role === "student"
            ? `Students have their own free account, and can link it with their ${kind}.`
            : `Ask someone who runs the ${kind} to set up its account.`}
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

function SchoolFields({
  kind,
  busy,
  error,
  logo,
  onLogo,
  person,
}: {
  kind: GroupKind;
  busy: boolean;
  error: string;
  logo: string;
  onLogo: (image: string) => void;
  person: ReturnType<typeof usePerson>;
}) {
  const school = kind === "school";
  const Word = school ? "School" : "Organisation";
  return (
    <>
      <h2 className="border-t pt-8 text-2xl font-bold">About you</h2>
      <Field
        name="name"
        label="Your name"
        hint={`You will be the main admin of this ${kind}. You can invite one more admin after we approve it.`}
        required
        maxLength={100}
        autoComplete="name"
      />
      <Field
        name="phone"
        type="tel"
        label="Your phone number"
        hint="Only our administrators see this."
        required
        maxLength={20}
        autoComplete="tel"
      />
      <PersonFields {...person} />
      <h2 className="border-t pt-8 text-2xl font-bold">About the {kind}</h2>
      <Field
        name="school"
        label={school ? "School" : "Organisation’s name"}
        required
        maxLength={120}
        autoComplete="organization"
      />
      <PictureField
        logo
        value={logo}
        onChange={onLogo}
        hint={`The ${kind}’s logo. It shows at the top of your menu.`}
      />
      <Field name="address" label={`${Word} address`} required minLength={5} maxLength={200} />
      <Field name="town" label="Town" required maxLength={80} />
      <SelectField name="state" label="State" required defaultValue="">
        <option value="">Choose</option>
        {states.map((name) => (
          <option key={name} value={name}>
            {stateLabel(name)}
          </option>
        ))}
      </SelectField>
      <Field
        name="school_phone"
        type="tel"
        label={`${Word}’s official phone number`}
        hint={`The number people call, not your own. We will call the ${kind} to check that you work there.`}
        required
        maxLength={20}
      />
      <Field
        name="website"
        label={`${Word}’s website or social media page (optional)`}
        maxLength={200}
      />
      <Field
        name="approval"
        label="Government approval or registration number (optional)"
        maxLength={60}
      />
      <Tick
        name="declared"
        required
        label={
          school
            ? "I confirm that I am the owner, principal, vice principal or an administrator of this school, and I have permission to register it."
            : "I confirm that I help to run this organisation, and I have permission to register it."
        }
        hint="If this is not true, we will close the account."
      />
      <FormError>{error}</FormError>
      <button
        type="submit"
        disabled={busy}
        className={buttonClass("cta", "justify-self-start disabled:opacity-60")}
      >
        {busy ? "Saving…" : "Send these details"}
      </button>
    </>
  );
}
