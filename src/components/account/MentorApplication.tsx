import { useId, useState, type FormEvent } from "react";

import { buttonClass } from "@/components/site/buttons";
import { supabase } from "@/integrations/supabase/client";
import { friendly } from "@/lib/account/details";
import type { MentorRow } from "@/lib/account/spreadsheet";
import {
  countWords,
  mentorSchema,
  MENTOR_CHARACTERS,
  MENTOR_WORDS,
} from "@/lib/account/validation";
import { makeOther, OTHER_LENGTH, readMentorSubjects } from "@/lib/account/other-subject";
import { useRefreshAccount } from "@/lib/account/use-account";
import { cn } from "@/lib/utils";

import { Field, FormError, SelectField } from "./fields";
import { SheetUpload } from "./SheetUpload";
import { SubjectChoices } from "./SubjectChoices";

function TextArea({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const words = countWords(value);
  const enough = words >= MENTOR_WORDS;
  return (
    <div>
      <label className="block font-semibold">
        {label}
        <span className="block font-normal text-muted-foreground">
          {hint} Write at least {MENTOR_WORDS} words.
        </span>
        <textarea
          rows={9}
          required
          maxLength={MENTOR_CHARACTERS}
          aria-describedby={id}
          className="mt-2 block w-full rounded-xl border-2 border-input bg-background px-4 py-3 font-normal"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      <p
        id={id}
        className={cn("mt-2 font-semibold", enough ? "text-primary" : "text-muted-foreground")}
      >
        {words} of {MENTOR_WORDS} words{enough ? ". That is enough." : ""}
      </p>
    </div>
  );
}

export function MentorApplication() {
  const refresh = useRefreshAccount();
  const [name, setName] = useState("");
  const [subjects, setSubjects] = useState<string[]>([]);
  const [bio, setBio] = useState("");
  const [experience, setExperience] = useState("");
  const [motivation, setMotivation] = useState("");
  const [adult, setAdult] = useState(false);
  const [people, setPeople] = useState<MentorRow[]>([]);
  const [filled, setFilled] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const fill = (person: MentorRow | undefined) => {
    setFilled("");
    if (!person) return;
    // Anything the file leaves out keeps what was typed.
    if (person.name) setName(person.name);
    const other = person.unknown.join(", ").slice(0, OTHER_LENGTH);
    if (person.subjects.length || other)
      setSubjects([...person.subjects, ...(other ? [makeOther(other)] : [])]);
    if (person.bio) setBio(person.bio);
    if (person.experience) setExperience(person.experience);
    if (person.motivation) setMotivation(person.motivation);
    setFilled(
      person.unknown.length
        ? `We filled in the form. This is not a JAMB subject we know, so we put it under Other: ${person.unknown.join(", ")}. Check it below.`
        : "We filled in the form. Check it, then send it.",
    );
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const checked = readMentorSubjects(subjects);
    if (checked.problem !== undefined) return setError(checked.problem);
    if (!adult) return setError("Mentors must be 18 or over.");
    const parsed = mentorSchema.safeParse({
      p_full_name: name,
      p_subjects: checked.subjects,
      p_bio: bio,
      p_experience: experience,
      p_motivation: motivation,
    });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check your details.");
    setBusy(true);
    const result = await supabase.rpc("apply_as_mentor", parsed.data);
    setBusy(false);
    if (result.error) return setError(friendly(result.error));
    return refresh();
  };

  return (
    <form className="grid max-w-2xl gap-7" onSubmit={(event) => void submit(event)}>
      <div className="rounded-2xl bg-tint p-5">
        <h2 className="text-xl font-bold">Already have your answers in Excel?</h2>
        <p className="mb-4 mt-1">
          Upload the file and we will fill in the form for you. You can check and change everything
          before you send it.
        </p>
        <SheetUpload
          label="Fill in from an Excel file"
          template="/mentor-details-template.xlsx"
          onRead={(rows) => {
            setPeople(rows);
            fill(rows.length === 1 ? rows[0] : undefined);
          }}
        />
        {people.length > 1 ? (
          <div className="mt-4 max-w-md">
            <SelectField
              label="This file has several people. Which one are you?"
              defaultValue=""
              onChange={(event) => fill(people[Number(event.target.value)])}
            >
              <option value="" disabled>
                Choose your name
              </option>
              {people.map((person, index) => (
                <option key={person.row} value={index}>
                  {person.name || `Row ${person.row}`}
                </option>
              ))}
            </SelectField>
          </div>
        ) : null}
        <p role="status" className="mt-3 font-semibold empty:hidden">
          {filled}
        </p>
      </div>
      <Field
        label="Full name"
        autoComplete="name"
        required
        maxLength={100}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <SubjectChoices chosen={subjects} onChange={setSubjects} />
      <TextArea
        label="Introduce yourself"
        hint="An introduction for students. Leave out your phone number and email."
        value={bio}
        onChange={setBio}
      />
      <TextArea
        label="Your experience"
        hint="Teaching, tutoring, mentoring, or how you got through JAMB yourself."
        value={experience}
        onChange={setExperience}
      />
      <TextArea
        label="Why do you want to help?"
        hint="Only our administrators read this."
        value={motivation}
        onChange={setMotivation}
      />
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          className="mt-0.5 size-6 shrink-0 accent-primary"
          checked={adult}
          onChange={(event) => setAdult(event.target.checked)}
        />
        I am 18 or over, and I will follow the mentor rules in the Terms.
      </label>
      <FormError>{error}</FormError>
      <button
        type="submit"
        disabled={busy}
        className={buttonClass("cta", "justify-self-start disabled:opacity-60")}
      >
        {busy ? "Sending…" : "Send my application"}
      </button>
    </form>
  );
}
