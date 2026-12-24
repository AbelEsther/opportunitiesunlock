import { Link } from "@tanstack/react-router";
import { Check, Cloud, CloudOff } from "lucide-react";
import { useEffect, useState } from "react";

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
import { useAccount } from "@/lib/account/use-account";
import { useStudy } from "@/lib/study/store";
import {
  claimWork,
  declineWork,
  deleteEverywhere,
  unclaimedWork,
  useSyncStatus,
} from "@/lib/study/sync";

/** Says truthfully where the student's work is right now. */
export function SavedWhere() {
  const status = useSyncStatus();
  const account = useAccount();
  const Icon = status === "saved" ? Check : status === "saving" ? Cloud : CloudOff;
  return (
    <div className="max-w-2xl text-muted-foreground" role="status">
      {status === "device" ? (
        <p>
          Your work is saved only in this browser, on this device. Clearing your browser data
          removes it.
          {account.status === "signed-out" ? (
            <>
              {" "}
              <Link to="/login" className="font-semibold text-primary underline underline-offset-4">
                Log in as a student
              </Link>{" "}
              to save it to your account.
            </>
          ) : null}
        </p>
      ) : (
        <p className="flex items-start gap-2">
          <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <span>
            {status === "saved"
              ? "Saved to your account. Log in on any phone or computer to see it."
              : status === "saving"
                ? "Saving to your account…"
                : status === "waiting"
                  ? "Saved on this device. It will go to your account when you have a connection."
                  : "Saved on this device. Saving to your account is not switched on yet."}
          </span>
        </p>
      )}
    </div>
  );
}

/** Asks before adding work that was done here by someone who had not logged in. */
export function ClaimWork() {
  const study = useStudy();
  const status = useSyncStatus();
  const [found, setFound] = useState(false);
  useEffect(() => {
    // Waits until the account's own copy has arrived, so that the two are joined properly.
    setFound(status === "saved" && unclaimedWork() !== null);
  }, [status, study]);
  if (!found) return null;
  return (
    <section className="mb-10 max-w-3xl rounded-2xl border-2 border-foreground p-5 sm:p-6">
      <h2 className="text-2xl font-bold">Is the other work on this device yours?</h2>
      <p className="mt-2 text-lg">
        Someone practised here without logging in. If it was you, add those scores to your account.
        If you already have a study plan, you keep it.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          className={buttonClass("cta")}
          onClick={() => {
            claimWork();
            setFound(false);
          }}
        >
          Yes, add it
        </button>
        <button
          type="button"
          className={buttonClass("outline")}
          onClick={() => {
            declineWork();
            setFound(false);
          }}
        >
          No, it is not mine
        </button>
      </div>
    </section>
  );
}

export function DeleteWork() {
  const status = useSyncStatus();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  // A student's scores belong to their account, and only an administrator can delete them.
  if (status !== "device")
    return (
      <p className="mt-2 max-w-2xl text-muted-foreground">
        Your scores stay in your account and cannot be changed.{" "}
        <Link to="/contact" className="font-semibold text-primary underline underline-offset-4">
          Contact us
        </Link>{" "}
        if you want your information deleted.
      </p>
    );
  const remove = async () => {
    setState("busy");
    try {
      await deleteEverywhere();
      setState("idle");
      setOpen(false);
    } catch {
      setState("failed");
    }
  };
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setState("idle");
      }}
    >
      <AlertDialogTrigger className={buttonClass("outline", "mt-4")}>
        Delete my saved work
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete your saved work?</AlertDialogTitle>
          <AlertDialogDescription className="text-base">
            This removes your subjects, study plan, answers, scores, notes and tutor lesson from
            this device. You cannot get them back.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {state === "failed" ? (
          <p role="alert" className="font-semibold text-destructive">
            We could not delete it. Try again.
          </p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel className={buttonClass("outline", "mt-0")}>Keep it</AlertDialogCancel>
          <button
            type="button"
            disabled={state === "busy"}
            className={buttonClass(
              "cta",
              "bg-destructive text-destructive-foreground hover:bg-destructive/90",
            )}
            onClick={() => void remove()}
          >
            {state === "busy" ? "Deleting…" : "Delete"}
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
