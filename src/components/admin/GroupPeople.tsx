import { EditProfile } from "@/components/account/EditProfile";
import { useAdminAccess } from "@/lib/account/security";
import { Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { Field, FormError } from "@/components/account/fields";
import { InviteEmail, useInviteEmail } from "@/components/account/InviteEmail";
import { TeacherList } from "@/components/account/TeacherList";
import { smallButton } from "@/components/site/Mailbox";
import { useRefreshAdmin, type AdminData } from "@/lib/account/admin";
import { canHaveStudents, change, schoolOfMentor, useSchoolStaff } from "@/lib/account/groups";
import { studentReview } from "@/lib/account/review";
import { site } from "@/lib/site";

import { Ask } from "./Ask";
import { Card, Choose } from "./Choose";
import { useAction } from "./People";
import { groupName, withNumber } from "./PeopleDesk";

const PAGE = 20;

/** The admins, mentors and students of one school or organisation, and ways to add and remove them. */
export function GroupPeople({
  data,
  school,
  emailNow,
  onEmailed,
}: {
  data: AdminData;
  school: AdminData["schools"][number];
  /** It was just added with an admin’s email, so the invitation goes out now. */
  emailNow: boolean;
  onEmailed: () => void;
}) {
  const { busy, error, run } = useAction();
  const refresh = useRefreshAdmin();
  const staff = useSchoolStaff().data?.find(({ id }) => id === school.id);
  const active = school.status === "active";
  const mentors = data.mentors.filter(
    (row) =>
      schoolOfMentor(data, row.user_id) === school.id &&
      data.teachers.get(row.user_id)?.status !== "removed",
  );
  const students = data.students.filter(({ school_id }) => school_id === school.id);
  const move = (name: "student" | "mentor", id: string, to: string | null) =>
    void run(() => change(`admin_move_${name}`, { [`p_${name}`]: id, p_school: to }));
  // Where they are now is in the name, so nobody is moved from another school by accident.
  const from = (id: string | null) => (id === null ? "" : `, now at ${groupName(data, id)}`);
  return (
    <>
      <FormError>{error}</FormError>
      <Admins school={school} staff={staff} emailNow={emailNow} onEmailed={onEmailed} />
      <Card title={`Mentors (${mentors.length} of ${school.teacher_limit})`}>
        <People
          rows={mentors.map((row) => ({
            id: row.user_id,
            name: withNumber(row),
            note:
              data.teachers.get(row.user_id)?.status === "pending" ? "Waiting for approval" : null,
          }))}
          section="mentors"
          empty="No mentors yet."
          busy={busy}
          what={`They go back to ${site.owner}, and their students here will have no mentor.`}
          onRemove={(id) => move("mentor", id, null)}
        />
        {active ? (
          <>
            <Choose
              label="Choose a mentor to add"
              button="Add mentor"
              options={data.mentors
                .filter(
                  (row) =>
                    canHaveStudents(data, row) && schoolOfMentor(data, row.user_id) !== school.id,
                )
                .map((row) => ({
                  id: row.user_id,
                  name: withNumber(row) + from(schoolOfMentor(data, row.user_id)),
                }))}
              busy={busy}
              confirm={() =>
                "They can then mentor students here. Their students in the group they leave will have no mentor until someone chooses another."
              }
              onChoose={(id) => move("mentor", id, school.id)}
            />
            <TeacherList
              school={school.name}
              room={school.teacher_limit - mentors.length}
              admin={{ id: school.id, invites: staff?.teachers ?? [], onChange: refresh }}
            />
          </>
        ) : null}
      </Card>
      <Card title={`Students (${students.length} of ${school.student_limit})`}>
        <People
          rows={students.map((row) => ({
            id: row.user_id,
            name: withNumber(row),
            note: row.mentor_id
              ? `Mentor: ${data.mentors.find(({ user_id }) => user_id === row.mentor_id)?.full_name}`
              : "No mentor",
          }))}
          section="students"
          empty="No students yet."
          busy={busy}
          what={`They go back to ${site.owner} and will have no mentor. Their scores stay with them.`}
          onRemove={(id) => move("student", id, null)}
        />
        {active ? (
          <Choose
            label="Choose a student to add"
            button="Add student"
            options={data.students
              .filter((row) => row.school_id !== school.id && studentReview(row) === "approved")
              .map((row) => ({ id: row.user_id, name: withNumber(row) + from(row.school_id) }))}
            busy={busy}
            confirm={() =>
              "The admins here will see their full name and subjects. They will need a mentor from this group."
            }
            onChoose={(id) => move("student", id, school.id)}
          />
        ) : null}
      </Card>
      {active ? (
        <Card title="Codes">
          <p>
            People without an account can create one and enter a code. Student code:{" "}
            <strong className="break-all font-mono">{school.student_code}</strong>. Teacher code:{" "}
            <strong className="break-all font-mono">{school.teacher_code}</strong>.
          </p>
        </Card>
      ) : null}
    </>
  );
}

function People({
  rows,
  section,
  empty,
  busy,
  what,
  onRemove,
}: {
  rows: { id: string; name: string; note: string | null }[];
  section: "students" | "mentors";
  empty: string;
  busy: boolean;
  what: string;
  onRemove: (id: string) => void;
}) {
  const [count, setCount] = useState(PAGE);
  if (!rows.length) return <p>{empty}</p>;
  return (
    <>
      <ul className="divide-y">
        {rows.slice(0, count).map(({ id, name, note }) => (
          <li key={id} className="flex flex-wrap items-center justify-between gap-3 py-2">
            <span className="min-w-0 break-words">
              <Link
                to="/admin"
                search={{ section, open: id }}
                className="font-semibold text-primary underline underline-offset-4"
              >
                {name}
              </Link>
              {note ? <span className="block text-muted-foreground">{note}</span> : null}
            </span>
            <Ask
              label="Remove"
              title={`Remove ${name} from this group?`}
              busy={busy}
              onYes={() => onRemove(id)}
            >
              {what}
            </Ask>
          </li>
        ))}
      </ul>
      {rows.length > count ? (
        <button
          type="button"
          className={smallButton("outline", "mt-2")}
          onClick={() => setCount(count + PAGE)}
        >
          Show more ({rows.length - count})
        </button>
      ) : null}
    </>
  );
}

/** One main admin, and up to one more. */
function Admins({
  school,
  staff,
  emailNow,
  onEmailed,
}: {
  emailNow: boolean;
  onEmailed: () => void;
  school: AdminData["schools"][number];
  staff: NonNullable<ReturnType<typeof useSchoolStaff>["data"]>[number] | undefined;
}) {
  const access = useAdminAccess().data;
  const { busy, error, run } = useAction();
  const sender = useInviteEmail();
  const { send } = sender;
  useEffect(() => {
    if (!emailNow) return;
    // First, so that it goes only once.
    onEmailed();
    void send({ kind: "school", school: school.id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [emailNow]);
  const [email, setEmail] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(() =>
      change("admin_invite_school_admin", { p_school: school.id, p_email: email }),
    ).then((saved) => {
      if (!saved) return;
      setEmail("");
      void sender.send({ kind: "school", school: school.id });
    });
  };
  const remove = () => void run(() => change("admin_remove_school_admin", { p_school: school.id }));
  return (
    <Card title="Admins">
      <ul className="divide-y">
        <li className="break-words py-2">
          {school.owner_id ? (
            <>
              <strong>{school.contact_name}</strong> (main admin), {school.email}
            </>
          ) : (
            "No main admin yet."
          )}
        </li>
        {staff?.second ? (
          <li className="flex flex-wrap items-center justify-between gap-3 py-2">
            <span className="min-w-0 break-words">
              <strong>{staff.second}</strong>, {staff.second_email}
            </span>
            <Ask label="Remove" title={`Remove ${staff.second}?`} busy={busy} onYes={remove}>
              They will not be able to open this group any more.
            </Ask>
          </li>
        ) : null}
        {staff?.invited ? (
          <li className="flex flex-wrap items-center justify-between gap-3 py-2">
            <span className="min-w-0 break-words">
              Invited: <strong className="break-all">{staff.invited}</strong>
            </span>
            <button
              type="button"
              disabled={busy}
              className={smallButton("outline", "disabled:opacity-60")}
              onClick={remove}
            >
              Cancel the invitation
            </button>
            <div className="w-full">
              <InviteEmail
                sender={sender}
                to={{ kind: "school", school: school.id }}
                email={staff.invited}
              />
            </div>
          </li>
        ) : null}
      </ul>
      {staff && !staff.second && !staff.invited && school.status === "active" ? (
        <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={submit}>
          <div className="min-w-0 max-w-sm flex-1 basis-56">
            <Field
              label={school.owner_id ? "Invite a second admin by email" : "Invite the main admin"}
              type="email"
              autoComplete="off"
              required
              maxLength={255}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className={smallButton("cta", "min-h-12 disabled:opacity-60")}
          >
            Invite
          </button>
        </form>
      ) : null}
      {access?.super ? (
        <div className="mt-4 border-t pt-4">
          <EditProfile kind="school" id={school.id} label="Edit the group and its admins" />
        </div>
      ) : null}
      <FormError>{error}</FormError>
    </Card>
  );
}
