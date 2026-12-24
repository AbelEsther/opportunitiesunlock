import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

import { joiningAs, type Joining } from "./joining";
import { dropView } from "./view-as";

type User = {
  id: string;
  email: string;
  /** What they said on the Join page. It only decides which form they see. */
  joining: Joining | undefined;
};
const RecoveryContext = createContext<boolean | undefined>(undefined);
/** They came from an invitation email and have still to choose a password. */
const InvitedContext = createContext<{ invited: boolean | undefined; done: () => void }>({
  invited: undefined,
  done: () => undefined,
});
const INVITED = "unlockjamb-invited";
const SessionContext = createContext<User | null | undefined>(undefined);
/** One listener owns session changes and removes private caches on logout. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [recovery, setRecovery] = useState<boolean>();
  const [invited, setInvited] = useState<boolean>();
  const [user, setUser] = useState<User | null>();
  const queries = useQueryClient();
  const router = useRouter();
  useEffect(() => {
    setRecovery(new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery");
    const link = new URLSearchParams(window.location.hash.slice(1)).get("type") === "invite";
    // Kept until they choose a password, in case they load the page again first.
    if (link) window.sessionStorage.setItem(INVITED, "yes");
    const waiting = window.sessionStorage.getItem(INVITED) === "yes";
    setInvited(waiting);
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      dropView(session?.user.id ?? null);
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (event === "SIGNED_OUT") {
        setRecovery(false);
        setInvited(false);
        window.sessionStorage.removeItem(INVITED);
      }
      // The login service may send them to another page. Only once they are logged in, or the link would be lost.
      if (link && session && window.location.pathname !== "/welcome")
        void router.navigate({ to: "/welcome", replace: true });
      setUser(
        session
          ? {
              id: session.user.id,
              email: session.user.email ?? "",
              joining: joiningAs(session.user.user_metadata),
            }
          : null,
      );
      if (event === "SIGNED_OUT") {
        void queries.cancelQueries();
        queries.clear();
        void router.invalidate();
      } else if (event === "SIGNED_IN" || event === "USER_UPDATED") {
        void router.invalidate();
        void queries.invalidateQueries();
      }
    });
    return () => data.subscription.unsubscribe();
  }, [queries, router]);
  return (
    <RecoveryContext.Provider value={recovery}>
      <InvitedContext.Provider
        value={{
          invited,
          done: () => {
            window.sessionStorage.removeItem(INVITED);
            setInvited(false);
          },
        }}
      >
        <SessionContext.Provider value={user}>{children}</SessionContext.Provider>
      </InvitedContext.Provider>
    </RecoveryContext.Provider>
  );
}
export const useInvited = () => useContext(InvitedContext);
export const useSessionUser = () => useContext(SessionContext);

export const useRecoverySession = () => useContext(RecoveryContext);
