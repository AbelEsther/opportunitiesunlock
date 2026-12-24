import { format } from "date-fns";
import { useEffect, useState, type FormEvent } from "react";

import { Field, FormError } from "@/components/account/fields";
import { MyPhones } from "@/components/account/TwoFactor";
import { TextArea } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toCsv } from "@/lib/account/admin";
import { friendly } from "@/lib/account/details";
import {
  useAdminAccess,
  useTeam,
  type AdminInvite,
  type AdminPerson,
} from "@/lib/account/security";
import { wat } from "@/lib/live/time";
import { site } from "@/lib/site";
import { call } from "@/lib/study/sync";

import { EditProfile } from "@/components/account/EditProfile";
import { MentorToo } from "@/components/account/StartMentoring";
import { InviteEmail, useInviteEmail } from "@/components/account/InviteEmail";

import { useAccessChange } from "./AdminOffers";
import { BoardState, Pill } from "./board";
import { Confirm } from "./People";

const small = "min-h-11 px-5";

/** Who runs the site. Every administrator can see this, but only the Super Admin can change it. */
export function Team() {
  const access = useAdminAccess().data;
  const team = useTeam(Boolean(access));
  // Approved a moment ago, so its line below sends the email once.
  const [fresh, setFresh] = useState<string | null>(null);
  if (access === null || (access && !access.owner_set))
    return (
      <section className="max-w-2xl text-lg">
        <h2 className="text-3xl font-bold">Administrators</h2>
        <p className="mt-2">
          {access === null
            ? "This is not switched on yet. Ask Lovable to apply docs/database/super-admin.sql."
            : `There is no Super Admin yet. Log in with ${site.contactEmail} to set it up. After that, you can invite administrators here.`}
        </p>
      </section>
    );
  if (!access || !team.data) return <BoardState query={team} />;
  const { admins, invites } = team.data;
  const open = invites.filter(({ status }) => status === "pending");
  const others = invites.filter(({ status }) => status !== "pending");
  return (
    <div className="grid gap-14">
      <section aria-labelledby="team">
        <h2 id="team" className="text-3xl font-bold">
          Administrators
        </h2>
        <p className="mt-2 max-w-2xl text-lg">
          {access.super
            ? "You are the Super Admin. Only you can approve, pause or remove an administrator."
            : "You can invite someone. The Super Admin must approve it before they can join."}
        </p>
        <MentorToo />
        <ul className="mt-6 max-w-3xl divide-y border-y">
          {admins.map((person) => (
            <Person key={person.id} person={person} change={access.super} />
          ))}
        </ul>
      </section>
      {open.length ? (
        <section aria-labelledby="waiting">
          <h3 id="waiting" className="text-2xl font-bold">
            Waiting for the Super Admin ({open.length})
          </h3>
          <ul className="mt-4 max-w-3xl divide-y border-y">
            {open.map((invite) => (
              <Invite
                key={invite.id}
                invite={invite}
                change={access.super}
                emailNow={invite.status === "approved" && fresh === invite.email}
                onEmailed={() => setFresh(null)}
                onApproved={setFresh}
              />
            ))}
          </ul>
        </section>
      ) : null}
      <InviteForm approve={access.super} onApproved={setFresh} />
      {others.length ? (
        <section aria-labelledby="invited">
          <h3 id="invited" className="text-2xl font-bold">
            Invitations
          </h3>
          <ul className="mt-4 max-w-3xl divide-y border-y">
            {others.map((invite) => (
              <Invite
                key={invite.id}
                invite={invite}
                change={access.super}
                emailNow={invite.status === "approved" && fresh === invite.email}
                onEmailed={() => setFresh(null)}
                onApproved={setFresh}
              />
            ))}
          </ul>
        </section>
      ) : null}
      <MyPhones />
      {access.super ? <ExportStudents /> : null}
    </div>
  );
}

function Person({ person, change }: { person: AdminPerson; change: boolean }) {
  const { busy, error, run } = useAccessChange();
  return (
    <li className="grid gap-3 py-5">
      <p className="flex flex-wrap items-center gap-2 text-lg font-semibold">
        <span className="break-all">{person.email}</span>
        <Pill strong={person.super}>{person.super ? "Super Admin" : "Admin"}</Pill>
        {person.me ? <Pill>You</Pill> : null}
        {person.suspended ? <Pill>Paused</Pill> : null}
        {person.offered ? <Pill>Asked to become Super Admin</Pill> : null}
      </p>
      <p className="text-muted-foreground">Administrator since {wat(person.since)}</p>
      {change ? <EditProfile kind="admin" id={person.id} name={person.email} /> : null}
      {change && !person.super ? (
        <div className="flex flex-wrap gap-3">
          {person.suspended ? (
            <button
              type="button"
              disabled={busy}
              className={buttonClass("cta", small)}
              onClick={() =>
                void run("admin_set_suspended", { p_user_id: person.id, p_suspended: false })
              }
            >
              Restore<span className="sr-only"> {person.email}</span>
            </button>
          ) : (
            <Confirm
              busy={busy}
              label="Pause"
              title={`Pause ${person.email}?`}
              onConfirm={() =>
                void run("admin_set_suspended", { p_user_id: person.id, p_suspended: true })
              }
            >
              They cannot open the admin pages until you restore them.
            </Confirm>
          )}
          <Confirm
            busy={busy}
            label="Remove"
            title={`Remove ${person.email} as an administrator?`}
            onConfirm={() => void run("super_remove_admin", { p_user: person.id })}
          >
            They lose administrator access straight away, and any invitations they sent are
            cancelled. You would have to invite them again. If they are a mentor too, they stay a
            mentor.
          </Confirm>
          {person.offered ? (
            <button
              type="button"
              disabled={busy}
              className={buttonClass("outline", small)}
              onClick={() => void run("cancel_ownership_offer")}
            >
              Take back the Super Admin offer
            </button>
          ) : person.suspended ? null : (
            <Transfer person={person} />
          )}
        </div>
      ) : null}
      <FormError>{error}</FormError>
    </li>
  );
}

/** They type the email, so that ownership never moves by one wrong tap. The other person must accept too. */
function Transfer({ person }: { person: AdminPerson }) {
  const { busy, error, run } = useAccessChange();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await run("super_offer_ownership", { p_user: person.id, p_email: email })) setOpen(false);
  };
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger className={buttonClass("outline", small)}>
        Make Super Admin<span className="sr-only">: {person.email}</span>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <form className="grid gap-4" onSubmit={(event) => void submit(event)}>
          <AlertDialogHeader>
            <AlertDialogTitle className="break-words">
              Make {person.email} the Super Admin?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              They must accept within 7 days. When they do, they control who is an administrator,
              and you become an ordinary administrator. Only they could change it back.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Field
            label="Type their email to go on"
            type="email"
            autoComplete="off"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <FormError>{error}</FormError>
          <AlertDialogFooter>
            <AlertDialogCancel className={buttonClass("outline", "mt-0")} disabled={busy}>
              Cancel
            </AlertDialogCancel>
            <button type="submit" disabled={busy} className={buttonClass("cta")}>
              {busy ? "Sending…" : "Send the offer"}
            </button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const statusText: Record<AdminInvite["status"], string> = {
  pending: "Waiting for approval",
  approved: "Approved, not accepted yet",
  rejected: "Not approved",
  cancelled: "Cancelled",
  accepted: "Accepted",
  expired: "Ran out",
};

function Invite({
  invite,
  change,
  emailNow,
  onEmailed,
  onApproved,
}: {
  invite: AdminInvite;
  change: boolean;
  emailNow: boolean;
  onEmailed: () => void;
  onApproved: (email: string) => void;
}) {
  const { busy, error, run } = useAccessChange();
  const sender = useInviteEmail();
  const { send } = sender;
  useEffect(() => {
    if (!emailNow) return;
    // First, so that it goes only once.
    onEmailed();
    void send({ kind: "admin", email: invite.email });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [emailNow]);
  const [copied, setCopied] = useState(false);
  const { status } = invite;
  return (
    <li className="grid gap-2 py-5">
      <p className="flex flex-wrap items-center gap-2 text-lg font-semibold">
        <span className="break-all">{invite.email}</span>
        <Pill strong={status === "pending"}>{statusText[status]}</Pill>
      </p>
      <p className="break-words">{invite.reason}</p>
      <p className="break-words text-muted-foreground">
        Invited by {invite.invited_by}, {wat(invite.created_at)}
        {invite.approved_by && invite.decided_at
          ? `. ${status === "rejected" ? "Turned down" : "Approved"} by ${invite.approved_by}, ${wat(invite.decided_at)}`
          : ""}
        {invite.accepted_at ? `. Accepted ${wat(invite.accepted_at)}` : ""}
        {status === "approved" && invite.expires_at ? `. Runs out ${wat(invite.expires_at)}` : ""}
      </p>
      {status === "approved" ? (
        <InviteEmail
          sender={sender}
          to={{ kind: "admin", email: invite.email }}
          email={invite.email}
        />
      ) : null}
      <div className="flex flex-wrap gap-3 empty:hidden">
        {status === "pending" && change ? (
          <>
            <Confirm
              quiet={false}
              busy={busy}
              label="Approve"
              title={`Approve ${invite.email}?`}
              onConfirm={() =>
                void run("decide_admin_invite", { p_id: invite.id, p_approve: true }).then(
                  (saved) => {
                    if (saved) onApproved(invite.email);
                  },
                )
              }
            >
              They will be able to see students’ details and safeguarding reports. Approve only
              someone you know and trust.
            </Confirm>
            <Confirm
              busy={busy}
              label="Turn down"
              title={`Turn down ${invite.email}?`}
              onConfirm={() =>
                void run("decide_admin_invite", { p_id: invite.id, p_approve: false })
              }
            >
              They will not become an administrator.
            </Confirm>
          </>
        ) : null}
        {status === "approved" ? (
          <button
            type="button"
            className={buttonClass("cta", small)}
            onClick={() =>
              void navigator.clipboard.writeText(`${window.location.origin}/admin-invite`).then(
                () => setCopied(true),
                () => setCopied(false),
              )
            }
          >
            {copied ? "Copied" : "Copy the link"}
          </button>
        ) : null}
        {(status === "approved" && (change || invite.mine)) ||
        (status === "pending" && invite.mine && !change) ? (
          <button
            type="button"
            disabled={busy}
            className={buttonClass("outline", small)}
            onClick={() => void run("cancel_admin_invite", { p_id: invite.id })}
          >
            Cancel the invitation
          </button>
        ) : null}
      </div>
      <FormError>{error}</FormError>
    </li>
  );
}

function InviteForm({
  approve,
  onApproved,
}: {
  approve: boolean;
  onApproved: (email: string) => void;
}) {
  const { busy, error, run } = useAccessChange();
  const [email, setEmail] = useState("");
  const [reason, setReason] = useState("");
  const [sent, setSent] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSent(false);
    if (await run("invite_admin", { p_email: email, p_reason: reason })) {
      if (approve) onApproved(email.trim().toLowerCase());
      setEmail("");
      setReason("");
      setSent(true);
    }
  };
  return (
    <section aria-labelledby="invite" className="max-w-xl">
      <h3 id="invite" className="text-2xl font-bold">
        Invite an administrator
      </h3>
      <form className="mt-4 grid gap-5" onSubmit={(event) => void submit(event)}>
        <Field
          label="Their email"
          hint="It can be one of our approved mentors, or an email with no account."
          type="email"
          autoComplete="off"
          required
          maxLength={255}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <TextArea
          label="Who they are, and why they need this"
          rows={2}
          required
          minLength={5}
          maxLength={500}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        <FormError>{error}</FormError>
        <p role="status" className="font-semibold empty:hidden">
          {sent
            ? approve
              ? "Approved. Look under Invitations to see whether the email went out."
              : "Sent to the Super Admin for approval."
            : ""}
        </p>
        <button
          type="submit"
          disabled={busy}
          className={buttonClass("cta", "justify-self-start disabled:opacity-60")}
        >
          {busy ? "Saving…" : approve ? "Invite them" : "Ask for approval"}
        </button>
      </form>
    </section>
  );
}

type Row = Record<string, string | number | boolean | string[] | null>;
const columns: [key: string, name: string][] = [
  ["number", "Number"],
  ["full_name", "Full name"],
  ["preferred_name", "Preferred name"],
  ["email", "Email"],
  ["state", "State"],
  ["subjects", "Subjects"],
  ["exam_year", "Exam year"],
  ["is_adult", "18 or over"],
  ["consent", "Consent"],
  ["review", "Review"],
  ["paused", "Paused"],
  ["guardian_name", "Parent or guardian"],
  ["guardian_email", "Parent or guardian’s email"],
  ["mentor", "Mentor"],
  ["school", "School"],
  ["joined", "Joined"],
];

function ExportStudents() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const download = async () => {
    setBusy(true);
    setError("");
    try {
      const rows = await call<Row[]>("super_export_students");
      const show = (value: Row[string] | undefined) =>
        value === true
          ? "Yes"
          : value === false
            ? "No"
            : Array.isArray(value)
              ? value.join("; ")
              : (value ?? "");
      const csv = toCsv([
        columns.map(([, name]) => name),
        ...rows.map((row) => columns.map(([key]) => show(row[key]))),
      ]);
      const address = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: "text/csv" }));
      const link = document.createElement("a");
      link.href = address;
      link.download = `students-${format(new Date(), "yyyy-MM-dd")}.csv`;
      link.click();
      URL.revokeObjectURL(address);
    } catch (caught) {
      setError(friendly(caught as Error));
    }
    setBusy(false);
  };
  return (
    <section aria-labelledby="export" className="max-w-2xl">
      <h3 id="export" className="text-2xl font-bold">
        Export all students
      </h3>
      <p className="mb-4 mt-2">
        A spreadsheet with every student’s details, including children and their parents. Keep it
        safe, share it with nobody who does not need it, and delete it when you finish. Each export
        is recorded.
      </p>
      <Confirm
        busy={busy}
        label="Export all students"
        title="Export every student’s details?"
        onConfirm={() => void download()}
      >
        The file is not protected by a password. Do this only on your own computer.
      </Confirm>
      <FormError>{error}</FormError>
    </section>
  );
}
