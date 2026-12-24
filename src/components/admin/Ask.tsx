import { useState, type ReactNode } from "react";

import { TextArea } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { smallButton } from "@/components/site/Mailbox";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

/** A decision, with a box that says what it does. */
export function Ask({
  label,
  title,
  children,
  busy,
  cta = false,
  reason = false,
  onYes,
}: {
  label: string;
  title: string;
  children: ReactNode;
  busy: boolean;
  cta?: boolean;
  /** Also asks for a reason, which the person sees. */
  reason?: boolean;
  onYes: (note: string) => void;
}) {
  const [note, setNote] = useState("");
  return (
    <AlertDialog>
      <AlertDialogTrigger
        disabled={busy}
        className={smallButton(cta ? "cta" : "outline", "disabled:opacity-60")}
      >
        {label}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="break-words">{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-base">{children}</AlertDialogDescription>
        </AlertDialogHeader>
        {reason ? (
          <TextArea
            label="Reason (optional)"
            hint="They will see it."
            maxLength={1000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel className={buttonClass("outline", "mt-0")}>Cancel</AlertDialogCancel>
          <AlertDialogAction className={buttonClass("cta")} onClick={() => onYes(note)}>
            {label}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
