import { useState } from "react";

import { smallButton } from "@/components/site/Mailbox";
import { sendInvitation } from "@/lib/account/invite.functions";
import type { InviteSent, InviteTo } from "@/lib/account/invite.server";

/** Sends the invitation, and remembers what really happened. */
export function useInviteEmail() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<InviteSent | null>(null);
  const send = async (to: InviteTo) => {
    setBusy(true);
    setResult(null);
    try {
      setResult(await sendInvitation({ data: { to, origin: window.location.origin } }));
    } catch {
      setResult({ problem: "failed" });
    }
    setBusy(false);
  };
  return { busy, result, send };
}
export type InviteSender = ReturnType<typeof useInviteEmail>;

const says = (result: InviteSent, email: string) =>
  "sent" in result
    ? result.sent === "invite"
      ? `We have emailed ${email} an invitation. The link lets them choose a password and accept. Ask them to look in their spam folder too.`
      : `${email} has a login here already, so we have emailed them a link to log in and accept. Ask them to look in their spam folder too.`
    : result.problem === "limit"
      ? "Too many emails have gone out this hour, so this one was not sent. Try again later, or tell them yourself."
      : result.problem === "none"
        ? "This invitation has changed. Refresh the page."
        : "We could not send the email. Try again, or tell them yourself.";

/** Under an open invitation: what happened to the email, and a way to send it again. */
export function InviteEmail({
  sender,
  to,
  email,
}: {
  sender: InviteSender;
  to: InviteTo;
  email: string;
}) {
  const { busy, result, send } = sender;
  return (
    <div className="grid justify-items-start gap-2">
      <p role="status" className="break-words font-semibold empty:hidden">
        {busy ? "Sending the email…" : result ? says(result, email) : ""}
      </p>
      <p className="text-muted-foreground">
        If the email does not arrive, they can join with this email on the Join page, confirm it,
        and open their dashboard.
      </p>
      <button
        type="button"
        disabled={busy}
        className={smallButton("outline", "disabled:opacity-60")}
        onClick={() => void send(to)}
      >
        {result && "sent" in result ? "Send it again" : "Email the invitation"}
      </button>
    </div>
  );
}
