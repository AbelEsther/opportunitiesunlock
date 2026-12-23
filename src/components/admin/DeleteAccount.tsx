import { useState, type ReactNode } from "react";

import { Field, FormError } from "@/components/account/fields";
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
import { useRefreshAdmin } from "@/lib/account/admin";
import { deleteAccount } from "@/lib/account/admin.functions";

const WORD = "DELETE";

/** It cannot be undone, so the administrator types a word before the button works. */
export function DeleteAccount({
  id,
  name,
  children,
}: {
  id: string;
  name: string;
  children: ReactNode;
}) {
  const refresh = useRefreshAdmin();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = typed.trim().toUpperCase() === WORD;
  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await deleteAccount({ data: { id } });
      if (result.error) setError(result.error.message);
      else {
        await refresh();
        setOpen(false);
      }
    } catch {
      setError("We could not delete this account. Check your connection and try again.");
    }
    setBusy(false);
  };
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (busy) return;
        setOpen(next);
        setTyped("");
        setError("");
      }}
    >
      <AlertDialogTrigger
        className={buttonClass("outline", "min-h-11 border-destructive px-5 text-destructive")}
      >
        Delete
        <span className="sr-only"> {name}</span>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (ready && !busy) void remove();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle className="break-words">Delete {name}?</AlertDialogTitle>
            <AlertDialogDescription className="text-base">{children}</AlertDialogDescription>
          </AlertDialogHeader>
          <p className="font-semibold">
            This cannot be undone. To stop someone for now, use Pause.
          </p>
          <Field
            label={`Type ${WORD} to go on`}
            autoComplete="off"
            autoCapitalize="characters"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
          <FormError>{error}</FormError>
          <AlertDialogFooter>
            <AlertDialogCancel className={buttonClass("outline", "mt-0")} disabled={busy}>
              Cancel
            </AlertDialogCancel>
            <button
              type="submit"
              disabled={!ready || busy}
              className={buttonClass(
                "cta",
                "bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50",
              )}
            >
              {busy ? "Deleting…" : "Delete this account"}
            </button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
