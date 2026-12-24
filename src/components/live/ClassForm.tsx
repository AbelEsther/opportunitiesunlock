import { useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Field, FormError, SelectField } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { call, useAction } from "@/lib/live/api";
import { fromBox, toBox } from "@/lib/live/time";
import type { Audience, HostClass, LiveQuiz, People } from "@/lib/live/types";
import { site } from "@/lib/site";
import { TopicField } from "./TopicField";
import { findSubject, subjects } from "@/lib/study/subjects";

import { Invites } from "./Invites";
import { TextArea, Tick } from "./parts";

const NEW_QUIZ = "new";

export function ClassForm({
  admin,
  school,
  people,
  quizzes,
  old,
  start,
  onSaved,
}: {
  /** They choose who is invited and who teaches. */
  admin: boolean;
  /** The name of the school or organisation it is for. */
  school?: string;
  people: People;
  quizzes: readonly LiveQuiz[];
  old: HostClass | null;
  start: {
    request?: string | undefined;
    subject?: string | undefined;
    topic?: string | undefined;
  };
  onSaved?: ((id: string) => void) | undefined;
}) {
  const navigate = useNavigate();
  const { run, busy, error } = useAction();
  const [subject, setSubject] = useState(old?.subject ?? start.subject ?? "");
  const [audience, setAudience] = useState<Audience>(old?.audience ?? (admin ? "all" : "mentees"));
  const [students, setStudents] = useState<string[]>(old?.students ?? []);
  // A mentor teaching for Opportunities Unlock or for their school can change the class, but not who is invited.
  const setsInvites = admin || !(old?.by_ou || old?.school_id);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const get = (name: string) => String(form.get(name) ?? "").trim();
    const quiz = get("quiz");
    const next = quiz === NEW_QUIZ;
    const saved = await run(() =>
      call<string>("save_class", {
        p_id: old?.id ?? null,
        p_weeks: old ? 1 : Number(get("weeks")),
        p: {
          title: get("title"),
          subject,
          topic: get("topic"),
          description: get("description"),
          starts_at: fromBox(get("starts")),
          minutes: Number(get("minutes")),
          audience,
          students,
          meeting_url: get("link"),
          notes_url: get("notes"),
          recorded: form.has("recorded"),
          practice_after: form.has("practice"),
          quiz_id: next ? "" : quiz,
          teacher_id: get("teacher"),
          request_id: start.request ?? "",
        },
      }),
    );
    if (!saved) return;
    if (next) void navigate({ to: "/live-quizzes/host", search: { for: saved.value } });
    else if (onSaved) onSaved(saved.value);
    else void navigate({ to: "/live-classes/$id", params: { id: saved.value } });
  };

  return (
    <form className="grid max-w-2xl gap-7" onSubmit={(event) => void submit(event)}>
      <Field
        name="title"
        label="Title"
        required
        minLength={3}
        maxLength={120}
        defaultValue={old?.title ?? start.topic}
      />
      <SelectField
        label="Subject"
        required
        value={subject}
        onChange={(event) => setSubject(event.target.value)}
      >
        <option value="">Choose a subject</option>
        {subjects.map(({ name }) => (
          <option key={name}>{name}</option>
        ))}
      </SelectField>
      <div>
        <TopicField
          key={subject}
          topics={findSubject(subject)?.topics ?? []}
          start={subject === (old?.subject ?? start.subject) ? (old?.topic ?? start.topic) : ""}
        />
      </div>
      <TextArea
        name="description"
        label="Short description"
        hint="What will students be able to do after this class?"
        required
        minLength={10}
        maxLength={600}
        defaultValue={old?.description}
      />
      <div className="grid gap-7 sm:grid-cols-2">
        <Field
          name="starts"
          type="datetime-local"
          label="Date and time"
          hint="Nigerian time (WAT)"
          required
          defaultValue={old ? toBox(old.starts_at) : undefined}
        />
        <Field
          name="minutes"
          type="number"
          label="Length in minutes"
          hint="10 to 240"
          required
          min={10}
          max={240}
          defaultValue={old?.minutes ?? 60}
        />
      </div>
      {old ? null : (
        <SelectField name="weeks" label="Repeat every week" defaultValue="1">
          <option value="1">No, just once</option>
          {[2, 3, 4, 6, 8, 12].map((weeks) => (
            <option key={weeks} value={weeks}>
              For {weeks} weeks
            </option>
          ))}
        </SelectField>
      )}
      {setsInvites ? (
        <Invites
          admin={admin}
          people={people}
          subject={subject}
          {...(school ? { everyone: "All students in your group" } : {})}
          audience={audience}
          students={students}
          onChange={(next, chosen) => {
            setAudience(next);
            setStudents(chosen);
          }}
        />
      ) : null}
      {admin && (!old || old.by_ou || old.school_id) ? (
        <SelectField name="teacher" label="Teacher" defaultValue={old?.teacher_id ?? ""}>
          <option value="">{school ?? site.owner}</option>
          {people.mentors.map((mentor) => (
            <option key={mentor.id} value={mentor.id}>
              {mentor.name} ({mentor.subjects.join(", ")})
            </option>
          ))}
        </SelectField>
      ) : null}
      <Field
        name="link"
        type="url"
        label="Google Meet or Zoom link (you can add it later)"
        hint="Only invited students can open it, from 10 minutes before the class. Without it, nobody can join."
        maxLength={500}
        placeholder="https://meet.google.com/"
        defaultValue={old?.meeting_url}
      />
      <Field
        name="notes"
        type="url"
        label="Link to notes or slides (optional)"
        hint="For example, a Google Drive link that anyone with the link can view."
        maxLength={500}
        placeholder="https://"
        defaultValue={old?.notes_url ?? undefined}
      />
      <SelectField
        name="quiz"
        label="Live quiz for afterwards (optional)"
        defaultValue={old?.quiz_id ?? ""}
      >
        <option value="">None</option>
        <option value={NEW_QUIZ}>Create a new one next</option>
        {quizzes.map((quiz) => (
          <option key={quiz.id} value={quiz.id}>
            {quiz.title} ({quiz.subject})
          </option>
        ))}
      </SelectField>
      <Tick
        name="practice"
        label="Suggest practice in this subject afterwards"
        defaultChecked={old?.practice_after ?? true}
      />
      <Tick
        name="recorded"
        label="This class will be recorded"
        hint="Students see this before they join. Record only the teacher’s screen and voice, because some students are under 18."
        defaultChecked={old?.recorded}
      />
      <FormError>{error}</FormError>
      <button
        type="submit"
        className={buttonClass("cta", "min-h-14 justify-self-start px-7 text-lg")}
        disabled={busy}
      >
        {busy ? "Saving…" : old ? "Save and tell students" : "Schedule and tell students"}
      </button>
      <p className="text-muted-foreground">
        Invited students see this under the bell at the top of the page when they next open the
        site. We do not send emails or texts.
      </p>
    </form>
  );
}
