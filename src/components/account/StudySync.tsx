import { useEffect } from "react";

import { useSessionUser } from "@/lib/account/session";
import { useViewing } from "@/lib/account/view-as";
import { useAccount } from "@/lib/account/use-account";
import { currentOwner, rollPlanOver, switchOwner, useStudy } from "@/lib/study/store";
import { startSync, useSyncStatus } from "@/lib/study/sync";

/** Shows each student their own work and saves it to their account. Draws nothing. */
export function StudySync() {
  const user = useSessionUser();
  const { status, ...account } = useAccount();
  const view = useViewing();
  // While viewing, work is kept apart and never sent.
  const pretend =
    view && status === "student" && "student" in account ? account.student.user_id : null;
  const id = view ? undefined : user?.id;
  const sync = useSyncStatus();
  const plan = useStudy()?.plan;
  const student = status === "student" && !("suspended" in account && account.suspended);
  const known = status !== "loading" && status !== "unreachable";

  useEffect(() => {
    if (user === undefined) return;
    if (view) return switchOwner(pretend);
    // Without a connection we cannot ask who they are, but their own copy here is still theirs.
    if (!id) switchOwner(null);
    else if (id !== currentOwner() && (known || currentOwner())) switchOwner(null);
  }, [user, id, known, view, pretend]);

  useEffect(() => (id && student ? startSync(id) : undefined), [id, student]);
  // Not while the account's own copy is still on its way, which may have a newer plan.
  const ready =
    user === null ||
    view !== null ||
    (known && !student) ||
    (id !== undefined && sync !== "device" && sync !== "saving");
  useEffect(() => {
    if (!ready || !plan) return;
    const roll = () => {
      if (!document.hidden) rollPlanOver(new Date());
    };
    roll();
    // The site may stay open on a phone from one week to the next.
    document.addEventListener("visibilitychange", roll);
    return () => document.removeEventListener("visibilitychange", roll);
  }, [ready, plan]);
  return null;
}
