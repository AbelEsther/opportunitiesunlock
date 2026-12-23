import { useState, type FormEvent } from "react";

import { FormError } from "@/components/account/fields";
import { TextArea } from "@/components/live/parts";
import { friendly } from "@/lib/account/details";
import { REPLY_LENGTH, sendReply, type MessageSource } from "@/lib/account/messages";
import { wat } from "@/lib/live/time";
import { cn } from "@/lib/utils";

import { buttonClass } from "./buttons";

export type Line = { id: string | number; mine: boolean; who: string; body: string; at: string };

/** Messages in order. The reader's own are on the right. */
export function Lines({ lines }: { lines: Line[] }) {
  return (
    <ol className="grid gap-3">
      {lines.map(({ id, mine, who, body, at }) => (
        <li
          key={id}
          className={cn(
            "w-fit max-w-[92%] rounded-2xl px-4 py-3",
            mine ? "justify-self-end bg-primary text-primary-foreground" : "border bg-background",
          )}
        >
          <p className="break-words text-sm">
            <strong>{who}</strong>, {wat(at)}
          </p>
          <p className="mt-1 whitespace-pre-line break-words">{body}</p>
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
  hint,
  onSent,
}: {
  admin?: boolean;
  source: MessageSource;
  id: string;
  label: string;
  hint?: string;
  onSent: () => Promise<unknown>;
}) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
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
    <form className="grid gap-3" onSubmit={(event) => void submit(event)}>
      <TextArea
        label={label}
        {...(hint ? { hint } : {})}
        rows={3}
        maxLength={REPLY_LENGTH}
        value={body}
        onChange={(event) => setBody(event.target.value)}
      />
      <FormError>{error}</FormError>
      <button
        type="submit"
        disabled={busy}
        className={buttonClass("cta", "min-h-11 justify-self-start disabled:opacity-60")}
      >
        {busy ? "Sending…" : "Send reply"}
      </button>
    </form>
  );
}
