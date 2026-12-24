import { Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Tick } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { supabase } from "@/integrations/supabase/client";
import { useAccountAction } from "@/lib/account/school";

import { saveMentorTime, type MentorTime } from "@/lib/account/mentor-time";
import { readMentorSubjects } from "@/lib/account/other-subject";

import { withPerson } from "@/lib/account/person";
import { PersonFields, usePerson } from "@/components/account/PersonFields";
import { thenPicture } from "@/lib/account/picture";
import { Field, FormError } from "./fields";
import { MentorTimeField } from "./MentorTimeField";
import { PictureField } from "./ProfilePicture";
import { SubjectChoices } from "./SubjectChoices";

/** For a teacher whose school has an account. The school approves them, not us. */
export function TeacherJoin({ startTime }: { startTime: MentorTime | undefined }) {
  const [time, setTime] = useState(startTime);
  const { busy, error, run } = useAccountAction();
  const [subjects, setSubjects] = useState<string[]>([]);
  const [picture, setPicture] = useState("");
  const person = usePerson({ from: 18 });
  const [problem, setProblem] = useState("");
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const checked = readMentorSubjects(subjects);
    if (checked.problem !== undefined) return setProblem(checked.problem);
    const about = person.read();
    if (about.problem !== undefined) return setProblem(about.problem);
    setProblem("");
    const form = new FormData(event.currentTarget);
    return void run(
      withPerson(
        about.person,
        thenPicture(picture, async () => {
          await saveMentorTime(time);
          return supabase.rpc("join_school_as_teacher", {
            p_code: String(form.get("code")),
            p_full_name: String(form.get("name")),
            p_subjects: checked.subjects,
            p_is_adult: form.has("adult"),
          });
        }),
      ),
    );
  };
  return (
    <form className="grid max-w-2xl gap-7" onSubmit={submit}>
      <p className="rounded-2xl bg-tint p-5">
        Ask your school for its <strong>teacher code</strong>. You will be added under that school,
        and the school approves you. If your school has uploaded a list of its teachers, log in with
        the email on that list and you will not need a code. If your school has no account yet, ask
        it to{" "}
        <Link to="/for-schools" className="font-semibold text-primary underline underline-offset-4">
          set one up
        </Link>
        .
      </p>
      <Field name="code" label="Teacher code" required maxLength={30} autoComplete="off" />
      <Field
        name="name"
        label="Full name"
        required
        minLength={2}
        maxLength={100}
        autoComplete="name"
      />
      <PictureField
        value={picture}
        onChange={setPicture}
        hint="A clear photo of your face, on your own. Students in your group see it beside your name."
      />
      <PersonFields {...person} />
      <MentorTimeField chosen="school" value={time} onChange={setTime} />
      <SubjectChoices chosen={subjects} onChange={setSubjects} />
      <Tick
        name="adult"
        required
        label="I am 18 or over, and I will follow the mentor rules in the Terms."
      />
      <FormError>{problem || error}</FormError>
      <button
        type="submit"
        disabled={busy}
        className={buttonClass("cta", "justify-self-start disabled:opacity-60")}
      >
        {busy ? "Joining…" : "Join my school"}
      </button>
    </form>
  );
}
