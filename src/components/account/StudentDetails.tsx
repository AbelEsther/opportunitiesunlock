import { stateLabel } from "@/lib/account/places";
import { useState, type FormEvent } from "react";

import { buttonClass } from "@/components/site/buttons";
import { Choice } from "@/components/study/Choice";
import { supabase } from "@/integrations/supabase/client";
import { friendly, jambSubjects, states } from "@/lib/account/details";
import { studentSchema } from "@/lib/account/validation";
import { useRefreshAccount } from "@/lib/account/use-account";
import { ENGLISH } from "@/lib/study/subjects";

import { thenPicture } from "@/lib/account/picture";

import { Field, FormError, SelectField } from "./fields";
import { PictureField } from "./ProfilePicture";

/** The second half of joining, after the student has confirmed their email. */
export function StudentDetails({ chosen }: { chosen: readonly string[] }) {
  const refresh = useRefreshAccount();
  const thisYear = new Date().getFullYear();
  const [fullName, setFullName] = useState("");
  const [preferredName, setPreferredName] = useState("");
  const [state, setState] = useState("");
  const [subjects, setSubjects] = useState<string[]>(
    [0, 1, 2].map((i) => chosen.filter((name) => name !== ENGLISH)[i] ?? ""),
  );
  const [year, setYear] = useState(thisYear + 1);
  const [adult, setAdult] = useState<boolean | null>(null);
  const [guardianName, setGuardianName] = useState("");
  const [guardianEmail, setGuardianEmail] = useState("");
  const [picture, setPicture] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (adult === null) return setError("Tell us whether you are 18 or over.");
    if (new Set(subjects).size !== 3 || subjects.includes(""))
      return setError("Choose three different subjects besides Use of English.");
    const parsed = studentSchema.safeParse({
      p_full_name: fullName,
      p_preferred_name: preferredName,
      p_state: state,
      p_subjects: [ENGLISH, ...subjects],
      p_exam_year: year,
      p_is_adult: adult,
      ...(adult ? {} : { p_guardian_name: guardianName, p_guardian_email: guardianEmail }),
    });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check your details.");
    setBusy(true);
    const { p_guardian_name, p_guardian_email, ...details } = parsed.data;
    const result = await thenPicture(picture, () =>
      supabase.rpc("register_student", {
        ...details,
        ...(p_guardian_name !== undefined ? { p_guardian_name } : {}),
        ...(p_guardian_email !== undefined ? { p_guardian_email } : {}),
      }),
    )();
    setBusy(false);
    if (result.error) return setError(friendly(result.error));
    return refresh();
  };

  return (
    <form className="grid max-w-xl gap-6" onSubmit={(event) => void submit(event)}>
      <Field
        label="Full name"
        autoComplete="name"
        required
        maxLength={100}
        value={fullName}
        onChange={(event) => setFullName(event.target.value)}
      />
      <Field
        label="What should we call you?"
        autoComplete="given-name"
        required
        maxLength={50}
        value={preferredName}
        onChange={(event) => setPreferredName(event.target.value)}
      />
      <PictureField
        value={picture}
        onChange={setPicture}
        hint="It shows at the top of your own menu. Only you see it."
      />
      <div className="grid gap-6 sm:grid-cols-2">
        <SelectField
          label="State where you live"
          required
          value={state}
          onChange={(event) => setState(event.target.value)}
        >
          <option value="">Choose</option>
          {states.map((name) => (
            <option key={name} value={name}>
              {stateLabel(name)}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Exam year"
          value={year}
          onChange={(event) => setYear(Number(event.target.value))}
        >
          {[0, 1, 2, 3].map((n) => (
            <option key={n}>{thisYear + n}</option>
          ))}
        </SelectField>
      </div>
      <fieldset className="grid gap-4 rounded-2xl bg-tint p-5">
        <legend className="float-left font-semibold">Your JAMB subjects</legend>
        <p className="clear-both">Use of English, and:</p>
        {subjects.map((subject, index) => (
          <SelectField
            key={index}
            label={`Subject ${index + 2}`}
            required
            value={subject}
            onChange={(event) =>
              setSubjects(subjects.map((old, i) => (i === index ? event.target.value : old)))
            }
          >
            <option value="">Choose</option>
            {jambSubjects.map((name) => (
              <option key={name} disabled={name !== subject && subjects.includes(name)}>
                {name}
              </option>
            ))}
          </SelectField>
        ))}
      </fieldset>
      <fieldset>
        <legend className="font-semibold">Are you 18 or over?</legend>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <Choice
            type="radio"
            name="adult"
            checked={adult === true}
            onChange={() => setAdult(true)}
          >
            Yes
          </Choice>
          <Choice
            type="radio"
            name="adult"
            checked={adult === false}
            onChange={() => setAdult(false)}
          >
            No
          </Choice>
        </div>
      </fieldset>
      {adult === false ? (
        <fieldset className="grid gap-6 rounded-2xl border-2 border-input p-5">
          <legend className="px-2 font-semibold">Your parent or guardian</legend>
          <p>
            We need their consent before you can use the AI study tutor, have a mentor, message
            other people here, or play ranked games with a nickname on the leaderboards.
          </p>
          <Field
            label="Their full name"
            required
            maxLength={100}
            value={guardianName}
            onChange={(event) => setGuardianName(event.target.value)}
          />
          <Field
            label="Their email"
            type="email"
            required
            value={guardianEmail}
            onChange={(event) => setGuardianEmail(event.target.value)}
          />
        </fieldset>
      ) : null}
      <p>
        An administrator checks each new account. You can practise and make a study plan while you
        wait.
      </p>
      <FormError>{error}</FormError>
      <button type="submit" disabled={busy} className={buttonClass("cta", "disabled:opacity-60")}>
        {busy ? "Saving…" : "Finish my account"}
      </button>
    </form>
  );
}
