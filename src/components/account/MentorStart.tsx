import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { Tick } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { withPerson } from "@/lib/account/person";
import { PersonFields, usePerson } from "@/components/account/PersonFields";
import { thenPicture } from "@/lib/account/picture";
import { PictureField } from "@/components/account/ProfilePicture";
import { teacherList, useAccountAction, type MyInvite } from "@/lib/account/school";

import { saveMentorTime, type MentorTime } from "@/lib/account/mentor-time";
import { readMentorSubjects } from "@/lib/account/other-subject";

import { Field, FormError } from "./fields";
import { MentorTimeField } from "./MentorTimeField";
import { MentorApplication } from "./MentorApplication";
import { SubjectChoices } from "./SubjectChoices";
import { TeacherJoin } from "./TeacherJoin";
import { WithSchool, type MentorWith } from "./WithSchool";

/** The second half of joining as a mentor: with a school, with Opportunities Unlock, or with neither. */
export function MentorStart({
  id,
  email,
  startWith,
  startTime,
}: {
  id: string;
  email: string;
  startWith: MentorWith | undefined;
  startTime: MentorTime | undefined;
}) {
  const [chosen, setChosen] = useState(startWith);
  const invites = useQuery({
    queryKey: ["account", "my-invites", id],
    retry: false,
    queryFn: teacherList.mine,
  });
  if (invites.isPending) return <Loading />;
  // If the check fails, they can still use a code or apply.
  const invite = invites.data?.[0];
  if (invite && (chosen === undefined || chosen === "school")) {
    return (
      <>
        <AcceptInvite invite={invite} startTime={startTime} />
        <p className="mt-8">
          <button
            type="button"
            className="min-h-11 font-semibold text-primary underline underline-offset-4"
            onClick={() => setChosen("us")}
          >
            I do not want to mentor with this school
          </button>
        </p>
      </>
    );
  }
  return (
    <>
      <div className="mb-10 max-w-2xl">
        <WithSchool chosen={chosen} onChange={setChosen} />
      </div>
      {chosen === undefined ? null : chosen === "school" ? (
        <TeacherJoin startTime={startTime} />
      ) : (
        <MentorApplication
          id={id}
          email={email}
          independent={chosen === "none"}
          startTime={startTime}
        />
      )}
    </>
  );
}

/** Their school put their email on its list, so it has already approved them. */
function AcceptInvite({
  invite,
  startTime,
}: {
  invite: MyInvite;
  startTime: MentorTime | undefined;
}) {
  const [time, setTime] = useState(startTime);
  const { busy, error, run } = useAccountAction();
  const [picture, setPicture] = useState("");
  const person = usePerson({ from: 18 });
  const [subjects, setSubjects] = useState<string[]>(invite.subjects);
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
          return teacherList.accept({
            p_school_id: invite.school_id,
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
      <div className="rounded-2xl bg-tint p-5">
        <h2 className="text-2xl font-bold">{invite.school_name} has added you as a teacher</h2>
        <p className="mt-2">Check these details, and you will join the school straight away.</p>
      </div>
      <Field
        name="name"
        label="Full name"
        required
        minLength={2}
        maxLength={100}
        autoComplete="name"
        defaultValue={invite.full_name}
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
        {busy ? "Joining…" : `Join ${invite.school_name}`}
      </button>
    </form>
  );
}
