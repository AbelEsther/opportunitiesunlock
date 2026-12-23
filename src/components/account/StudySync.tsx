import { useEffect } from "react";

import { useSessionUser } from "@/lib/account/session";
import { useAccount } from "@/lib/account/use-account";
import { currentOwner, switchOwner } from "@/lib/study/store";
import { startSync } from "@/lib/study/sync";

/** Shows each student their own work and saves it to their account. Draws nothing. */
export function StudySync() {
  const user = useSessionUser();
  const { status, ...account } = useAccount();
  const id = user?.id;
  const student = status === "student" && !("suspended" in account && account.suspended);
  const known = status !== "loading" && status !== "unreachable";

  useEffect(() => {
    if (user === undefined) return;
    // Without a connection we cannot ask who they are, but their own copy here is still theirs.
    if (!id) switchOwner(null);
    else if (id !== currentOwner() && (known || currentOwner())) switchOwner(null);
  }, [user, id, known]);

  useEffect(() => (id && student ? startSync(id) : undefined), [id, student]);
  return null;
}
