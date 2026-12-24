import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { buttonClass } from "@/components/site/buttons";
import { friendly } from "@/lib/account/details";
import {
  genders,
  nobody,
  readPerson,
  savePerson,
  socialSites,
  toPerson,
  useMyPerson,
  type Person,
  type PersonRules,
  type SavedPerson,
  type SocialSite,
} from "@/lib/account/person";

import { Field, FormError, SelectField } from "./fields";

/** The answers so far. Someone who gave them before does not type them again. */
export function usePerson(rules: PersonRules) {
  const { data } = useMyPerson();
  const [person, setPerson] = useState<Person | null>(null);
  const saved = data?.saved;
  const value = person ?? (saved ? toPerson(saved) : nobody);
  return { rules, value, set: setPerson, read: () => readPerson(value, rules) };
}

const gridClass = "grid gap-6 sm:grid-cols-2";

/** Age, gender, WhatsApp and social media. On every registration form, and on My details. */
export function PersonFields({
  value,
  set,
  rules,
  optional = false,
}: Pick<ReturnType<typeof usePerson>, "value" | "rules"> & {
  set: (person: Person | null) => void;
  /** For staff changing something else about a person who has not given these. */
  optional?: boolean;
}) {
  const change = (next: Partial<Person>) => set({ ...value, ...next });
  const socials = value.socials.length ? value.socials : [{ site: "" as const, url: "" }];
  const edit = (index: number, next: Partial<Person["socials"][number]>) =>
    change({ socials: socials.map((one, i) => (i === index ? { ...one, ...next } : one)) });
  return (
    <>
      <div className={gridClass}>
        <Field
          label="Age"
          type="number"
          inputMode="numeric"
          required={!optional}
          min={rules.from}
          max={100}
          value={value.age}
          onChange={(event) => change({ age: event.target.value })}
        />
        <SelectField
          label="Gender"
          required={!optional}
          value={value.gender}
          onChange={(event) => change({ gender: event.target.value })}
        >
          <option value="">Choose</option>
          {genders.map(([key, name]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </SelectField>
      </div>
      <Field
        label={rules.whatsappOptional ? "WhatsApp number (if you have one)" : "WhatsApp number"}
        hint={`Only our administrators see it${rules.from < 18 ? ", never your mentor or other students" : ""}.`}
        type="tel"
        autoComplete="tel"
        maxLength={24}
        required={!rules.whatsappOptional}
        value={value.whatsapp}
        onChange={(event) => change({ whatsapp: event.target.value })}
      />
      <fieldset>
        <legend className="font-semibold">Social media (optional)</legend>
        <p className="text-muted-foreground">
          Choose one that you have, and add your link. Only our administrators see it.
        </p>
        <div className="mt-3 grid gap-4">
          {socials.map((social, index) => {
            const place = socialSites.find(({ site }) => site === social.site);
            return (
              <div key={index} className="grid gap-3 sm:grid-cols-[11rem_minmax(0,1fr)_auto]">
                <SelectField
                  label="Which one?"
                  value={social.site}
                  onChange={(event) => edit(index, { site: event.target.value as SocialSite | "" })}
                >
                  <option value="">Choose</option>
                  {socialSites.map(({ site, name }) => (
                    <option
                      key={site}
                      value={site}
                      disabled={socials.some((one, i) => i !== index && one.site === site)}
                    >
                      {name}
                    </option>
                  ))}
                </SelectField>
                <Field
                  label="Your link"
                  inputMode="url"
                  autoCapitalize="none"
                  maxLength={200}
                  placeholder={place?.example ?? ""}
                  value={social.url}
                  onChange={(event) => edit(index, { url: event.target.value })}
                />
                {social.site || social.url || socials.length > 1 ? (
                  <button
                    type="button"
                    className={buttonClass("ghost", "min-h-12 justify-self-start self-end px-3")}
                    onClick={() => change({ socials: socials.filter((_, i) => i !== index) })}
                  >
                    Remove
                    <span className="sr-only"> {place?.name ?? "this link"}</span>
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
        {socials.length < socialSites.length && socials.at(-1)?.site ? (
          <button
            type="button"
            className={buttonClass("outline", "mt-4 min-h-11 px-4")}
            onClick={() => change({ socials: [...socials, { site: "", url: "" }] })}
          >
            Add another
          </button>
        ) : null}
      </fieldset>
    </>
  );
}

const genderName = (gender: string) => genders.find(([key]) => key === gender)?.[1] ?? "";
const month = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

/** What someone gave, as rows. Used by the person and by administrators. */
export function PersonFacts({ saved }: { saved: SavedPerson }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 [&_dd]:break-words [&_dt]:font-semibold">
      <div>
        <dt>Age</dt>
        <dd>
          {saved.age} (given in {month.format(new Date(saved.age_on))})
        </dd>
      </div>
      <div>
        <dt>Gender</dt>
        <dd>{genderName(saved.gender)}</dd>
      </div>
      <div>
        <dt>WhatsApp</dt>
        <dd>{saved.whatsapp ?? "Not given"}</dd>
      </div>
      <div>
        <dt>Social media</dt>
        <dd>
          {saved.socials.length
            ? saved.socials.map(({ site, url }) => (
                <a
                  key={site}
                  href={url}
                  target="_blank"
                  rel="noreferrer nofollow"
                  className="mr-4 inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4"
                >
                  {socialSites.find((one) => one.site === site)?.name}
                </a>
              ))
            : "Not given"}
        </dd>
      </div>
    </dl>
  );
}

/** On My details. People who joined before these were asked for can add them here. */
export function MyPerson({ rules }: { rules: PersonRules }) {
  const queries = useQueryClient();
  const query = useMyPerson();
  const person = usePerson(rules);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { set } = person;
  useEffect(() => {
    if (!editing) set(null);
  }, [editing, set]);
  if (!query.data?.on) return null;
  const { saved } = query.data;
  return (
    <section aria-labelledby="about-you">
      <h2 id="about-you" className="text-2xl font-bold">
        About you
      </h2>
      <p className="mb-4 mt-2">Only you and our administrators can see this.</p>
      {editing ? (
        <form
          className="grid gap-6"
          onSubmit={(event) => {
            event.preventDefault();
            const checked = person.read();
            if (checked.problem !== undefined) return setError(checked.problem);
            setBusy(true);
            setError("");
            return void savePerson(checked.person)
              .then(() => queries.invalidateQueries({ queryKey: ["account", "person"] }))
              .then(() => setEditing(false))
              .catch((problem: Error) => setError(friendly(problem)))
              .finally(() => setBusy(false));
          }}
        >
          <PersonFields {...person} />
          <FormError>{error}</FormError>
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={busy}
              className={buttonClass("cta", "disabled:opacity-60")}
            >
              {busy ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              className={buttonClass("outline")}
              onClick={() => {
                setError("");
                setEditing(false);
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          {saved ? <PersonFacts saved={saved} /> : <p>You have not added these yet.</p>}
          <button
            type="button"
            className={buttonClass("outline", "mt-4")}
            onClick={() => setEditing(true)}
          >
            {saved ? "Change these" : "Add your age, gender and WhatsApp"}
          </button>
        </>
      )}
    </section>
  );
}
