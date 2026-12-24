import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Field, FormError } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { call, useAction, useLive } from "@/lib/live/api";
import { classPhase, endOf, useNow, watClock } from "@/lib/live/time";
import type { HostClass, LiveClass } from "@/lib/live/types";

import { cn } from "@/lib/utils";
import { call as callAny } from "@/lib/study/sync";

import { Confirm } from "./Confirm";
import { AddTime } from "./ExtraTime";
import { Section, TextArea, Tick } from "./parts";

const understoodText = { yes: "Understood", partly: "Partly understood", no: "Did not understand" };

const statuses = [
  ["present", "Present"],
  ["absent", "Absent"],
  ["excused", "Excused"],
] as const;
type Status = (typeof statuses)[number][0];
const statusOf = (one: HostClass["attendance"][number]): Status | null =>
  one.attended ? "present" : one.excused ? "excused" : one.marked ? "absent" : null;

/** What the teacher or an administrator sees on a class page. */
export function ClassHost({ item, who }: { item: LiveClass; who: string }) {
  const query = useLive<HostClass>("class_for_host", { p_id: item.id }, { who, often: true });
  const { run, busy, error } = useAction();
  const queries = useQueryClient();
  const [saved, setSaved] = useState(false);
  const phase = classPhase(item, useNow());
  if (query.isError) return <p className="text-lg">We could not load the class details.</p>;
  if (!query.data) return <Loading />;
  const data = query.data;
  const came = data.attendance.filter(({ attended }) => attended).length;
  const excused = data.attendance.filter((one) => one.excused).length;
  const missing = data.attendance.filter(({ marked }) => marked === false);
  const unmarked = missing.length;
  const mark = (p_student: string, p_status: Status) =>
    call("set_attendance", { p_id: item.id, p_student, p_status });

  const finish = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const get = (name: string) => String(form.get(name) ?? "").trim();
    setSaved(false);
    const done = await run(() =>
      call("finish_class", {
        p_id: item.id,
        p: { replay_url: get("replay"), notes_url: get("notes"), summary: get("summary") },
      }),
    );
    setSaved(Boolean(done));
  };

  return (
    <>
      {phase !== "over" && !item.cancelled ? (
        <div>
          {data.meeting_url ? null : <AddLink id={item.id} />}
          <div className="flex flex-wrap gap-3">
            {data.meeting_url ? (
              <a
                href={data.meeting_url}
                target="_blank"
                rel="noreferrer"
                className={buttonClass("cta")}
              >
                Open the meeting
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            ) : null}
            <Link
              to="/live-classes/host"
              search={{ id: item.id }}
              className={buttonClass("outline")}
            >
              Change this class
            </Link>
            <Confirm
              label="Cancel this class"
              title="Cancel this class?"
              text="Invited students will see that it is cancelled. You cannot bring it back."
              yes="Cancel the class"
              onYes={() => void run(() => call("cancel_class", { p_id: item.id }))}
            />
          </div>
          <FormError>{error}</FormError>
          <div className="mt-6">
            <AddTime
              choices={[5, 10, 15, 30]}
              note={`This class ends at ${watClock(endOf(item))} (Nigerian time). Invited students see the new time on the site. Google Meet and Zoom have their own time limits, which this does not change.`}
              onAdd={async (p_minutes) => {
                await call("add_class_time", { p_id: item.id, p_minutes });
                await queries.invalidateQueries({ queryKey: ["live"] });
              }}
            />
          </div>
          <div className="mt-8 max-w-3xl rounded-2xl bg-tint px-5 py-5">
            <h2 className="text-xl font-bold">Keep the class safe</h2>
            <ul className="mt-2 grid list-disc gap-1.5 pl-6">
              <li>Turn on the waiting room, and let in only names you recognise.</li>
              <li>Mute students when they join, and let only the teacher share a screen.</li>
              <li>Never ask a student to turn on their camera or share contact details.</li>
              {item.recorded ? (
                <li>Remind everyone that you are recording before you start.</li>
              ) : null}
            </ul>
          </div>
        </div>
      ) : null}

      {item.cancelled ? null : (
        <Section id="quiz" title="Live quiz for this class">
          {data.quiz_id ? (
            <Link
              to="/live-quizzes/$id"
              params={{ id: data.quiz_id }}
              className={buttonClass("outline")}
            >
              Open the quiz
            </Link>
          ) : (
            <>
              <p className="mb-4 max-w-2xl text-lg">
                Make a quiz on {item.topic} for these students to take after the class.
              </p>
              <Link
                to="/live-quizzes/host"
                search={{ for: item.id }}
                className={buttonClass("outline")}
              >
                Create a live quiz
              </Link>
            </>
          )}
        </Section>
      )}

      <Section id="questions" title={`Questions from students (${data.questions.length})`}>
        {data.questions.length ? (
          <ul className="max-w-3xl divide-y border-y">
            {data.questions.map((question, index) => (
              <li key={index} className="break-words py-3 text-lg">
                <strong>{question.name}:</strong> {question.body}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-lg">No questions yet.</p>
        )}
      </Section>

      {phase === "over" && !item.cancelled ? (
        <Section id="after" title="After the class">
          <form className="grid max-w-2xl gap-6" onSubmit={(event) => void finish(event)}>
            <TextArea
              name="summary"
              label="Short summary"
              maxLength={2000}
              defaultValue={data.summary ?? ""}
            />
            <Field
              name="replay"
              type="url"
              label="Replay link"
              hint="Only invited students see it here. Anyone they pass it to may be able to open it, so use an unlisted link."
              placeholder="https://"
              maxLength={500}
              defaultValue={data.replay_url ?? ""}
            />
            <Field
              name="notes"
              type="url"
              label="Link to notes or slides"
              placeholder="https://"
              maxLength={500}
              defaultValue={data.notes_url ?? ""}
            />
            <FormError>{error}</FormError>
            {saved ? (
              <p role="status" className="font-semibold">
                Saved. Invited students can see it now.
              </p>
            ) : null}
            <button
              type="submit"
              className={buttonClass("cta", "justify-self-start")}
              disabled={busy}
            >
              Save
            </button>
          </form>
        </Section>
      ) : null}

      <Section
        id="attendance"
        title={phase === "later" ? `Invited (${data.attendance.length})` : "Attendance"}
      >
        {phase === "later" ? null : (
          <p className="mb-4 max-w-3xl text-lg">
            {came} of {data.attendance.length} present
            {excused ? `, ${excused} excused` : ""}
            {unmarked ? `, ${unmarked} not marked` : ""}. A student is marked present when they
            press Join class. Correct the list if someone did not stay, or came another way. “Not
            marked” never counts as absent.
          </p>
        )}
        {data.attendance.length === 0 ? <p className="text-lg">Nobody is invited yet.</p> : null}
        {phase === "over" && missing.length ? (
          <Confirm
            label={`Mark the ${missing.length === 1 ? "last one" : `other ${missing.length}`} absent`}
            title={`Mark ${missing.length === 1 ? "1 student" : `${missing.length} students`} absent?`}
            text={`${missing.map(({ name }) => name).join(", ")}. You can still change each one afterwards.`}
            yes="Mark absent"
            onYes={() =>
              void run(async () => {
                for (const { id } of missing) await mark(id, "absent");
              })
            }
          />
        ) : null}
        <ul className="mt-4 grid max-w-3xl gap-x-8 divide-y border-y empty:hidden">
          {data.attendance.map((student) => (
            <li
              key={student.id}
              className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3"
            >
              {phase === "later" ? (
                <span className="font-semibold">{student.name}</span>
              ) : student.marked !== undefined ? (
                <>
                  <span className="min-w-0 flex-1 basis-40 break-words font-semibold">
                    {student.name}
                  </span>
                  <span
                    role="group"
                    aria-label={`Attendance for ${student.name}`}
                    className="flex flex-wrap gap-2"
                  >
                    {statuses.map(([status, label]) => {
                      const on = statusOf(student) === status;
                      return (
                        <button
                          key={status}
                          type="button"
                          aria-pressed={on}
                          disabled={busy}
                          className={cn(
                            "min-h-11 rounded-full border-2 px-4 font-semibold",
                            on
                              ? "border-foreground bg-foreground text-background"
                              : "border-input hover:bg-secondary",
                          )}
                          onClick={() => void run(() => mark(student.id, status))}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </span>
                </>
              ) : (
                <Tick
                  label={student.name}
                  checked={student.attended}
                  disabled={busy}
                  onChange={(event) => {
                    const p_attended = event.target.checked;
                    void run(() =>
                      call("mark_attendance", { p_id: item.id, p_student: student.id, p_attended }),
                    );
                  }}
                />
              )}
              {student.understood ? (
                <span className="text-muted-foreground">
                  {understoodText[student.understood]}, {student.stars} of 5
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}

/** A class can be scheduled first, and the link added when they have it. */
function AddLink({ id }: { id: string }) {
  const { run, busy, error } = useAction();
  return (
    <form
      className="mb-6 grid max-w-2xl gap-4 rounded-2xl border-2 border-foreground px-5 py-5"
      onSubmit={(event) => {
        event.preventDefault();
        const p_url = String(new FormData(event.currentTarget).get("link")).trim();
        void run(() => callAny("set_class_link", { p_id: id, p_url }));
      }}
    >
      <Field
        name="link"
        type="url"
        label="Add the Google Meet or Zoom link"
        hint="Nobody can join until you add it. Invited students are told when it is ready."
        required
        maxLength={500}
        placeholder="https://meet.google.com/"
      />
      <FormError>{error}</FormError>
      <button type="submit" disabled={busy} className={buttonClass("cta", "justify-self-start")}>
        {busy ? "Saving…" : "Save the link"}
      </button>
    </form>
  );
}
