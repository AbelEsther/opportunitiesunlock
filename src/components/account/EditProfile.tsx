import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { TextArea } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { friendly, states } from "@/lib/account/details";
import { nobody, readPerson, toPerson, type SavedPerson } from "@/lib/account/person";
import { stateLabel } from "@/lib/account/places";
import { organisationRoles, schoolRoles } from "@/lib/account/school";
import { useSessionUser } from "@/lib/account/session";
import { isMissing } from "@/lib/live/api";
import { ENGLISH } from "@/lib/study/subjects";
import { call } from "@/lib/study/sync";

import { Field, FormError, SelectField } from "./fields";
import { JambSubjects } from "./JambSubjects";
import { PersonFields } from "./PersonFields";
import { SubjectChoices } from "./SubjectChoices";
import { WhereYouLive } from "./WhereYouLive";

/** A school’s id is its own. Everyone else’s is their account’s. */
export type ProfileKind = "student" | "mentor" | "admin" | "school";
type Fields = Record<string, string | number | string[]>;
/** docs/database/edit-profiles.sql decides who may change whom, and which answers they see. */
type Editable = {
  by: "self" | "team" | "school" | "super";
  fields: Fields;
  person_allowed: boolean;
  person: SavedPerson | null;
};

const small = "min-h-11 px-5 disabled:opacity-60";

/** A button that opens a form to change someone’s details. Numbers and emails are never in it. */
export function EditProfile({
  kind,
  id,
  name,
  label = "Edit details",
}: {
  kind: ProfileKind;
  id: string;
  /** Who it is, for a screen reader, where the page has more than one. */
  name?: string;
  label?: string;
}) {
  const [open, setOpen] = useState<Editable | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<"" | "saved" | "subjects">("");
  const mine = useSessionUser()?.id === id;
  const start = async () => {
    setBusy(true);
    setError("");
    setSaved("");
    try {
      setOpen(await call<Editable>("profile_to_edit", { p_kind: kind, p_id: id }));
    } catch (problem) {
      setError(
        isMissing(problem)
          ? "Changing details will open soon."
          : friendly(problem as { message: string }),
      );
    }
    setBusy(false);
  };
  if (open)
    return (
      <Form
        kind={kind}
        id={id}
        from={open}
        onClose={(result) => {
          setSaved(result);
          setOpen(null);
        }}
      />
    );
  return (
    <div className="grid justify-items-start gap-2">
      <button
        type="button"
        disabled={busy}
        className={buttonClass("outline", small)}
        onClick={() => void start()}
      >
        {busy ? "Opening…" : label}
        {name ? <span className="sr-only">: {name}</span> : null}
      </button>
      <p role="status" className="font-semibold empty:hidden">
        {saved ? "Saved." : ""}
      </p>
      {saved === "subjects" ? <NewPlan mine={mine} /> : null}
      <FormError>{error}</FormError>
    </div>
  );
}

/** The plan was made for the old subjects, and has scores behind it, so it is never changed for them. */
const NewPlan = ({ mine }: { mine: boolean }) =>
  mine ? (
    <p>
      If you have a study plan, it still has your old subjects.{" "}
      <Link to="/get-started" className="font-semibold text-primary underline underline-offset-4">
        Make a new study plan
      </Link>
    </p>
  ) : (
    <p>If they have a study plan, it keeps the old subjects until they make a new one.</p>
  );

function Form({
  kind,
  id,
  from,
  onClose,
}: {
  kind: ProfileKind;
  id: string;
  from: Editable;
  onClose: (result: "" | "saved" | "subjects") => void;
}) {
  const queries = useQueryClient();
  const { by, fields } = from;
  const [value, setValue] = useState<Fields>(() => ({
    ...fields,
    ...(kind === "student"
      ? {
          subjects: [0, 1, 2].map(
            (i) => (fields["subjects"] as string[]).filter((name) => name !== ENGLISH)[i] ?? "",
          ),
        }
      : {}),
  }));
  const [person, setPerson] = useState(from.person ? toPerson(from.person) : nobody);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const has = (key: string) => key in fields;
  const text = (key: string) => String(value[key] ?? "");
  const list = (key: string) => value[key] as string[];
  const set = (next: Fields) => setValue((old) => ({ ...old, ...next }));
  const input = (key: string, label: string, max: number, hint?: string) => (
    <Field
      label={label}
      {...(hint ? { hint } : {})}
      required={fields[key] !== ""}
      maxLength={max}
      autoComplete="off"
      value={text(key)}
      onChange={(event) => set({ [key]: event.target.value })}
    />
  );
  // Staff can put the rest right without a WhatsApp number they do not have.
  const rules = { from: kind === "student" ? 10 : 18, whatsappOptional: true };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const p: Record<string, unknown> = { ...value };
    if (kind === "student") {
      const chosen = list("subjects");
      if (new Set(chosen).size !== 3 || chosen.includes(""))
        return setError("Choose three different subjects besides Use of English.");
      const subjects = [ENGLISH, ...chosen];
      // In another order they are still the same.
      const old = fields["subjects"] as string[];
      p["subjects"] = subjects.every((name) => old.includes(name)) ? old : subjects;
      p["exam_year"] = Number(value["exam_year"]);
    }
    if (kind === "mentor" && list("subjects").length === 0)
      return setError("Choose at least one subject.");
    for (const key of ["hours_per_week", "max_students"]) if (has(key)) p[key] = Number(value[key]);
    if (touched) {
      const checked = readPerson(person, rules);
      if (checked.problem !== undefined) return setError(checked.problem);
      p["person"] = checked.person;
    }
    setBusy(true);
    try {
      await call<null>("edit_profile", { p_kind: kind, p_id: id, p });
      await queries.invalidateQueries();
      return onClose(
        kind === "student" && p["subjects"] !== fields["subjects"] ? "subjects" : "saved",
      );
    } catch (problem) {
      setError(friendly(problem as { message: string }));
      return setBusy(false);
    }
  };

  const mine = by === "self";
  const thisYear = new Date().getFullYear();
  const years = [
    ...new Set([Number(fields["exam_year"]), ...[0, 1, 2, 3].map((n) => thisYear + n)]),
  ].sort();
  const roles = [
    ...new Set([
      String(fields["contact_role"] ?? ""),
      ...(fields["kind"] === "organisation" ? organisationRoles : schoolRoles),
    ]),
  ].filter(Boolean);
  const stateField = (label: string) => (
    <SelectField
      label={label}
      required
      value={text("state")}
      onChange={(event) => set({ state: event.target.value })}
    >
      {states.map((name) => (
        <option key={name} value={name}>
          {stateLabel(name)}
        </option>
      ))}
    </SelectField>
  );

  return (
    <form className="grid max-w-xl gap-6 text-base" onSubmit={(event) => void submit(event)}>
      {kind === "student" ? (
        <>
          {input("full_name", "Full name", 100)}
          {input(
            "preferred_name",
            mine ? "What should we call you?" : "The name they like to be called",
            50,
          )}
          <div className="grid gap-6 sm:grid-cols-2">
            {stateField(mine ? "State where you live" : "State where they live")}
            <SelectField
              label="Exam year"
              value={text("exam_year")}
              onChange={(event) => set({ exam_year: event.target.value })}
            >
              {years.map((year) => (
                <option key={year}>{year}</option>
              ))}
            </SelectField>
          </div>
          <JambSubjects
            title={mine ? "Your JAMB subjects" : "Their JAMB subjects"}
            subjects={list("subjects")}
            onChange={(subjects) => set({ subjects })}
          />
        </>
      ) : kind === "mentor" ? (
        <>
          {input("full_name", "Full name", 100)}
          <SubjectChoices
            chosen={list("subjects")}
            onChange={(subjects) => set({ subjects })}
            title="Subjects they can help with"
          />
          <TextArea
            label="Bio"
            hint="Students read this. Use 20 to 100 words, with no email, phone number or link."
            rows={5}
            maxLength={1000}
            value={text("bio")}
            onChange={(event) => set({ bio: event.target.value })}
          />
          {has("experience") ? (
            <TextArea
              label="Experience"
              hint="If you change this, use at least 50 words."
              rows={6}
              maxLength={4000}
              value={text("experience")}
              onChange={(event) => set({ experience: event.target.value })}
            />
          ) : null}
          {has("country") ? (
            <>
              <WhereYouLive country={text("country")} state={text("state")} onChange={set} />
              {input("qualification", "Highest qualification", 120)}
              {input("course", "Course", 120)}
              {input("institution", "University or school", 120)}
              {input("current_role_text", "Current role", 120)}
              <div className="grid items-end gap-6 sm:grid-cols-2">
                <Field
                  label="Hours a week"
                  type="number"
                  inputMode="numeric"
                  required
                  min={1}
                  max={40}
                  value={text("hours_per_week")}
                  onChange={(event) => set({ hours_per_week: event.target.value })}
                />
                <Field
                  label="Students they can support"
                  type="number"
                  inputMode="numeric"
                  required
                  min={1}
                  max={50}
                  value={text("max_students")}
                  onChange={(event) => set({ max_students: event.target.value })}
                />
              </div>
            </>
          ) : null}
        </>
      ) : kind === "admin" ? (
        <Field
          label="Name"
          required
          minLength={2}
          maxLength={60}
          autoComplete="off"
          value={text("name")}
          onChange={(event) => set({ name: event.target.value })}
        />
      ) : (
        <>
          {input("name", "Name of the school or organisation", 120)}
          <div className="grid items-end gap-6 sm:grid-cols-2">
            {input("town", "Town", 80)}
            {stateField("State")}
          </div>
          {input("address", "Address", 200)}
          {input("school_phone", "Official phone number", 20)}
          {input("contact_name", "Main admin’s name", 100)}
          <SelectField
            label="Main admin’s role"
            value={text("contact_role")}
            onChange={(event) => set({ contact_role: event.target.value })}
          >
            {roles.map((role) => (
              <option key={role}>{role}</option>
            ))}
          </SelectField>
          {input("phone", "Main admin’s phone number", 20)}
          {has("second_name") ? input("second_name", "Second admin’s name", 100) : null}
        </>
      )}
      {from.person_allowed ? (
        <PersonFields
          value={person}
          rules={rules}
          optional={from.person === null}
          set={(next) => {
            setTouched(true);
            setPerson(next ?? nobody);
          }}
        />
      ) : null}
      {mine ? null : (
        <p className="text-muted-foreground">
          We tell them that their details were changed. Their number and email stay the same.
        </p>
      )}
      <FormError>{error}</FormError>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={buttonClass("cta", small)}>
          {busy ? "Saving…" : "Save"}
        </button>
        <button
          type="button"
          disabled={busy}
          className={buttonClass("outline", small)}
          onClick={() => onClose("")}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
