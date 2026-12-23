import { useId, useState, type FormEvent } from "react";

import { buttonClass } from "@/components/site/buttons";
import { Choice } from "@/components/study/Choice";
import { supabase } from "@/integrations/supabase/client";
import { friendly, jambSubjects } from "@/lib/account/details";
import {
  countWords,
  mentorSchema,
  MENTOR_CHARACTERS,
  MENTOR_WORDS,
} from "@/lib/account/validation";
import { useRefreshAccount } from "@/lib/account/use-account";
import { ENGLISH } from "@/lib/study/subjects";
import { cn } from "@/lib/utils";

import { Field, FormError } from "./fields";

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
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (subjects.length === 0 || subjects.length > 10)
      return setError("Choose between 1 and 10 subjects.");
    if (!adult) return setError("Mentors must be 18 or over.");
    const parsed = mentorSchema.safeParse({
      p_full_name: name,
      p_subjects: subjects,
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
      <Field
        label="Full name"
        autoComplete="name"
        required
        maxLength={100}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <fieldset>
        <legend className="font-semibold">Subjects you can help with</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {[ENGLISH, ...jambSubjects].map((subject) => (
            <Choice
              key={subject}
              type="checkbox"
              name="mentor-subject"
              checked={subjects.includes(subject)}
              onChange={() =>
                setSubjects(
                  subjects.includes(subject)
                    ? subjects.filter((other) => other !== subject)
                    : [...subjects, subject],
                )
              }
            >
              {subject}
            </Choice>
          ))}
        </div>
      </fieldset>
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
