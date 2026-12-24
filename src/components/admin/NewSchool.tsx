import { useState, type FormEvent } from "react";

import { Field, FormError, SelectField } from "@/components/account/fields";
import { Tick } from "@/components/live/parts";
import { PaneBody, PlainHead, smallButton } from "@/components/site/Mailbox";
import { change } from "@/lib/account/groups";
import { states } from "@/lib/account/details";
import { OTHER, stateLabel } from "@/lib/account/places";
import { organisationRoles, schoolRoles, type GroupKind } from "@/lib/account/school";

import { useAction } from "./People";

/** Our administrators set up a school or organisation themselves. It is active straight away. */
export function NewSchool({
  onBack,
  onDone,
}: {
  onBack: () => void;
  /** `invited` is true when a main admin was named, so the email can go out. */
  onDone: (id: string, invited: boolean) => void;
}) {
  const { busy, error, run } = useAction();
  const [kind, setKind] = useState<GroupKind>("school");
  const [role, setRole] = useState("");
  const [checked, setChecked] = useState(false);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const p = {
      ...Object.fromEntries(form),
      admin_email: String(form.get("admin_email") ?? "").trim(),
      kind,
      checked,
    };
    let id: unknown;
    void run(async () => {
      const result = await change("admin_create_school", { p });
      id = result.value;
      return result;
    }).then(() => {
      if (typeof id === "string") onDone(id, Boolean(p.admin_email));
    });
  };
  return (
    <>
      <PlainHead title="Add a school or organisation" onBack={onBack} />
      <PaneBody label="Add a school or organisation">
        <form className="grid max-w-2xl gap-5" onSubmit={submit}>
          <SelectField
            label="What are you adding?"
            value={kind}
            onChange={(event) => {
              setKind(event.target.value as GroupKind);
              // Schools and organisations have different roles.
              setRole("");
            }}
          >
            <option value="school">A school</option>
            <option value="organisation">An organisation</option>
          </SelectField>
          <Field name="name" label="Its name" required minLength={2} maxLength={120} />
          <div className="grid gap-5 @4xl:grid-cols-2">
            <Field name="town" label="Town" required minLength={2} maxLength={80} />
            <SelectField name="state" label="State" required defaultValue="">
              <option value="" disabled>
                Choose
              </option>
              {states.map((name) => (
                <option key={name} value={name}>
                  {stateLabel(name)}
                </option>
              ))}
            </SelectField>
            <Field name="contact_name" label="Main contact" required maxLength={100} />
            <div className="grid content-start gap-4">
              <SelectField
                // When it is Other, the box below is what we save.
                {...(role === OTHER ? {} : { name: "contact_role" })}
                label="Their role"
                required
                value={role}
                onChange={(event) => setRole(event.target.value)}
              >
                <option value="" disabled>
                  Choose
                </option>
                {(kind === "school" ? schoolRoles : organisationRoles).map((name) => (
                  <option key={name}>{name}</option>
                ))}
                <option>{OTHER}</option>
              </SelectField>
              {role === OTHER ? (
                <Field
                  name="contact_role"
                  label="Type their role"
                  required
                  minLength={2}
                  maxLength={80}
                  autoComplete="off"
                />
              ) : null}
            </div>
            <Field name="phone" label="Their phone number" type="tel" required maxLength={20} />
            <Field
              name="admin_email"
              label="Email of its main admin (optional)"
              type="email"
              maxLength={255}
            />
            <Field
              name="student_limit"
              label="Students allowed"
              type="number"
              min={1}
              max={100000}
              required
            />
            <Field
              name="teacher_limit"
              label="Mentors allowed"
              type="number"
              min={1}
              max={10000}
              required
            />
          </div>
          <p className="text-muted-foreground">
            If you give the admin’s email, we email them an invitation when you add this.
          </p>
          <Tick
            label="I have confirmed that this is a real school or organisation"
            required
            checked={checked}
            onChange={(event) => setChecked(event.target.checked)}
          />
          <FormError>{error}</FormError>
          <button
            type="submit"
            disabled={busy}
            className={smallButton("cta", "justify-self-start px-6 disabled:opacity-60")}
          >
            {busy ? "Adding…" : "Add it"}
          </button>
        </form>
      </PaneBody>
    </>
  );
}
