import { useState } from "react";

import { friendly } from "@/lib/account/details";
import { REPLY_LENGTH, sendReply, type MessageSource } from "@/lib/account/messages";
import { wat } from "@/lib/live/time";
import { cn } from "@/lib/utils";

import { Composer } from "./Mailbox";

export type Line = { id: string | number; mine: boolean; who: string; body: string; at: string };

/** Messages in order. The reader's own are on the right. */
export function Lines({ lines }: { lines: Line[] }) {
  return (
    <ol className="grid gap-3">
      {lines.map(({ id, mine, who, body, at }) => (
        <li
          key={id}
          className={cn(
            "w-fit max-w-[88%] rounded-2xl px-4 py-2.5",
            mine
              ? "justify-self-end rounded-br-md bg-primary text-primary-foreground"
              : "rounded-bl-md border bg-background",
          )}
        >
          <p className="break-words text-sm">
            <strong>{who}</strong>, {wat(at)}
          </p>
          <p className="mt-0.5 whitespace-pre-line break-words">{body}</p>
        </li>
      ))}
    </ol>
  );
}

export function ReplyForm({
  admin = false,
  source,
  id,
  label,
  note,
  onSent,
}: {
  admin?: boolean;
  source: MessageSource;
  id: string;
  label: string;
  note?: string;
  onSent: () => Promise<unknown>;
}) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const send = async () => {
    if (!body.trim()) return setError("Write your reply first.");
    setBusy(true);
    setError("");
    try {
      await sendReply(admin, source, id, body);
      setBody("");
      await onSent();
    } catch (problem) {
      setError(friendly(problem as Error));
    }
    return setBusy(false);
  };
  return (
    <Composer
      label={label}
      {...(note ? { note } : {})}
      send="Send reply"
      busy={busy}
      error={error}
      maxLength={REPLY_LENGTH}
      value={body}
      onChange={setBody}
      onSend={() => void send()}
    />
  );
}
