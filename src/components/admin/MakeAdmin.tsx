import { Link } from "@tanstack/react-router";

import { FormError } from "@/components/account/fields";
import { InviteEmail, useInviteEmail } from "@/components/account/InviteEmail";
import type { AdminData } from "@/lib/account/admin";
import { canHaveStudents, change, schoolOfMentor, useSchoolStaff } from "@/lib/account/groups";
import { useAdminAccess, useTeam } from "@/lib/account/security";
import { site } from "@/lib/site";

import { Ask } from "./Ask";
import { Card } from "./Choose";
import { useAction } from "./People";
import type { Mentor } from "./PeopleDesk";

const teamLink = (
  <Link
    to="/admin"
    search={{ section: "team" }}
    className="font-semibold text-primary underline underline-offset-4"
  >
    Administrators
  </Link>
);

/** A mentor can be an admin too: of UnlockJAMB, or of the school or organisation they mentor with. */
export function MakeAdmin({ data, mentor }: { data: AdminData; mentor: Mentor }) {
  const school = data.schools.find(({ id }) => id === schoolOfMentor(data, mentor.user_id));
  return (
    <Card title="Admin too">
      {!canHaveStudents(data, mentor) ? (
        <p>Only an approved mentor whose account is not paused can be an admin too.</p>
      ) : school ? (
        <GroupAdmin school={school} mentor={mentor} />
      ) : (
        <TeamAdmin mentor={mentor} />
      )}
    </Card>
  );
}

/** The Super Admin’s choice is an approval. Anyone else’s waits for the Super Admin, as on the Administrators page. */
function TeamAdmin({ mentor }: { mentor: Mentor }) {
  const access = useAdminAccess().data;
  const team = useTeam(access?.owner_set === true).data;
  const { busy, error, run } = useAction();
  const sender = useInviteEmail();
  if (!access?.owner_set || !team) return null;
  const email = mentor.email.toLowerCase();
  if (team.admins.some(({ id }) => id === mentor.user_id))
    return (
      <p>
        {mentor.full_name} is an administrator of {site.name} as well as a mentor. You can see this
        under {teamLink}.
      </p>
    );
  const invite = team.invites.find(
    (one) => one.email === email && (one.status === "pending" || one.status === "approved"),
  );
  if (invite)
    return invite.status === "pending" ? (
      <p>Waiting for the Super Admin to approve this, under {teamLink}.</p>
    ) : (
      <div className="grid gap-3">
        <p>
          Invited, and not accepted yet. They will see it on their dashboard when they log in. To
          cancel it, go to {teamLink}.
        </p>
        <InviteEmail sender={sender} to={{ kind: "admin", email }} email={email} />
      </div>
    );
  const ask = async () => {
    const saved = await run(() =>
      change("invite_admin", {
        p_email: email,
        p_reason: `Already a mentor with ${site.owner}: ${mentor.full_name}.`,
      }),
    );
    if (saved && access.super) await sender.send({ kind: "admin", email });
  };
  return (
    <>
      <p className="mb-3">
        {mentor.full_name} can help to run {site.name}, and keep their students.
      </p>
      <Ask
        cta
        label={access.super ? "Make them an admin too" : "Ask to make them an admin too"}
        title={`Make ${mentor.full_name} an administrator too?`}
        busy={busy}
        onYes={() => void ask()}
      >
        They will see every student’s details, and safeguarding reports. Choose only someone you
        know and trust. They stay a mentor.{" "}
        {access.super
          ? "We email them an invitation. It starts when they accept it and set up two-factor authentication."
          : "The Super Admin has to approve it first."}
      </Ask>
      <FormError>{error}</FormError>
    </>
  );
}

function GroupAdmin({ school, mentor }: { school: AdminData["schools"][number]; mentor: Mentor }) {
  const staff = useSchoolStaff().data?.find(({ id }) => id === school.id);
  const { busy, error, run } = useAction();
  const sender = useInviteEmail();
  if (!staff) return null;
  const email = mentor.email.toLowerCase();
  if (school.owner_id === mentor.user_id)
    return (
      <p>
        {mentor.full_name} is the main admin of {school.name}, as well as a mentor there.
      </p>
    );
  if (staff.second_email?.toLowerCase() === email)
    return (
      <p>
        {mentor.full_name} is an admin of {school.name}, as well as a mentor there.
      </p>
    );
  if (staff.invited?.toLowerCase() === email)
    return (
      <div className="grid gap-3">
        <p>
          Invited to be an admin of {school.name}, and not accepted yet. They will see it on their
          dashboard when they log in.
        </p>
        <InviteEmail sender={sender} to={{ kind: "school", school: school.id }} email={email} />
      </div>
    );
  if (staff.second)
    return (
      <p>
        {school.name} has its two admins already. Remove one under Schools and organisations first.
      </p>
    );
  const invite = async () => {
    const saved = await run(() =>
      change("admin_invite_school_admin", { p_school: school.id, p_email: email }),
    );
    if (saved) await sender.send({ kind: "school", school: school.id });
  };
  return (
    <>
      <p className="mb-3">
        {mentor.full_name} mentors with {school.name}, so they can be an admin of that group. They
        would see only its own people.
      </p>
      <Ask
        cta
        label={`Make them an admin of ${school.name}`}
        title={`Make ${mentor.full_name} an admin of ${school.name}?`}
        busy={busy}
        onYes={() => void invite()}
      >
        They will see its teachers and students, and can match them. They stay a mentor. We email
        them an invitation, and it starts when they accept it.
        {staff.invited ? ` This takes the place of the invitation to ${staff.invited}.` : ""}
      </Ask>
      <FormError>{error}</FormError>
    </>
  );
}
