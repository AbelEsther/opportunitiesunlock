import { Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { buttonClass } from "@/components/site/buttons";
import type { Tables } from "@/integrations/supabase/types";
import { friendly } from "@/lib/account/details";
import { BIO_WORDS } from "@/lib/account/mentor-application";
import { readMentorSubjects } from "@/lib/account/other-subject";
import { useAccount, useRefreshAccount } from "@/lib/account/use-account";
import { site } from "@/lib/site";
import { call } from "@/lib/study/sync";

import { savePicture } from "@/lib/account/picture";
import { Field, FormError } from "./fields";
import { savePerson } from "@/lib/account/person";
import { PersonFields, usePerson } from "./PersonFields";
import { PictureField } from "./ProfilePicture";
import { LongAnswer } from "./MentorFields";
import { SubjectChoices } from "./SubjectChoices";

const link = "font-semibold text-primary underline underline-offset-4";

/** On an administrator’s pages, for someone who is not a mentor yet. */
export function MentorToo() {
  const account = useAccount();
  if ((account.status !== "new" && account.status !== "school") || account.mentor) return null;
  return (
    <p className="mt-4 text-lg">
      Would you like to help students yourself?{" "}
      <Link to="/become-a-mentor" className={link}>
        Be a mentor too
      </Link>
      . You stay an administrator.
    </p>
  );
}

/** For an administrator, here or of a school. They are trusted already, so there is no application to review. */
export function StartMentoring({
  mentor,
  school,
}: {
  mentor: Tables<"mentors"> | null;
  school?: string;
}) {
  const refresh = useRefreshAccount();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [picture, setPicture] = useState("");
  const person = usePerson({ from: 18 });
  const [bio, setBio] = useState("");
  const [subjects, setSubjects] = useState<string[]>([]);
  const [ticked, setTicked] = useState({ adult: false, conduct: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (mentor)
    return (
      <div>
        <p className="text-lg">You are a mentor too, with this same account.</p>
        <Link
          to="/dashboard"
          search={school ? { section: "students" } : {}}
          className={buttonClass("cta", "mt-6")}
        >
          Open my mentoring
        </Link>
      </div>
    );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const read = readMentorSubjects(subjects);
    if (read.problem !== undefined) return setError(read.problem);
    const about = person.read();
    if (about.problem !== undefined) return setError(about.problem);
    setBusy(true);
    setError("");
    try {
      await savePerson(about.person);
      await call<null>("start_mentoring", {
        p_full_name: name,
        p_subjects: read.subjects,
        p_bio: bio,
        p_adult: ticked.adult,
        p_conduct: ticked.conduct,
      });
      if (picture) await savePicture(picture).catch(() => undefined);
      await refresh();
      return await navigate({ to: "/dashboard", search: school ? { section: "students" } : {} });
    } catch (problem) {
      setError(friendly(problem as Error));
      return setBusy(false);
    }
  };
  return (
    <form className="grid max-w-2xl gap-7" onSubmit={(event) => void submit(event)}>
      <div className="text-lg">
        <h2 className="text-2xl font-bold">Be a mentor with this account</h2>
        <p className="mt-2">
          You stay an administrator, and you can have your own students as well. You do not need to
          apply. {school ? `You mentor students of ${school}, and use one mentor place.` : null}
        </p>
        <p className="mt-2">
          The chats you have with your own students can be read by the other administrators, like
          every mentor’s.
        </p>
      </div>
      <Field
        label="Your full name"
        hint="Students see it."
        required
        minLength={2}
        maxLength={100}
        autoComplete="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <PersonFields {...person} />
      {school ? null : (
        <PictureField
          value={picture}
          onChange={setPicture}
          hint="A clear photo of your face, on your own. Students in your group see it beside your name."
        />
      )}
      <SubjectChoices chosen={subjects} onChange={setSubjects} />
      <LongAnswer
        label="Short bio"
        hint="Introduce yourself to students. Leave out your phone number, email and links."
        {...BIO_WORDS}
        rows={5}
        characters={1000}
        value={bio}
        onChange={setBio}
      />
      <div className="grid gap-4">
        <label className="flex gap-3">
          <input
            type="checkbox"
            required
            className="mt-0.5 size-6 shrink-0 accent-primary"
            checked={ticked.adult}
            onChange={(event) => setTicked({ ...ticked, adult: event.target.checked })}
          />
          I am at least 18 years old.
        </label>
        <label className="flex gap-3">
          <input
            type="checkbox"
            required
            className="mt-0.5 size-6 shrink-0 accent-primary"
            checked={ticked.conduct}
            onChange={(event) => setTicked({ ...ticked, conduct: event.target.checked })}
          />
          <span>
            I agree to the {site.name}{" "}
            <Link to="/mentor-code" target="_blank" className={link}>
              mentor code of conduct
            </Link>
            .
          </span>
        </label>
      </div>
      <FormError>{error}</FormError>
      <button
        type="submit"
        disabled={busy}
        className={buttonClass("cta", "justify-self-start disabled:opacity-60")}
      >
        {busy ? "Saving…" : "Start mentoring"}
      </button>
    </form>
  );
}
