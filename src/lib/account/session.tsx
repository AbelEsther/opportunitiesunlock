import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

type User = { id: string; email: string };
const RecoveryContext = createContext<boolean | undefined>(undefined);
const SessionContext = createContext<User | null | undefined>(undefined);
/** One listener owns session changes and removes private caches on logout. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [recovery, setRecovery] = useState<boolean>();
  const [user, setUser] = useState<User | null>();
  const queries = useQueryClient();
  const router = useRouter();
  useEffect(() => {
    setRecovery(new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery");
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (event === "SIGNED_OUT") setRecovery(false);
      setUser(session ? { id: session.user.id, email: session.user.email ?? "" } : null);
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
      <SessionContext.Provider value={user}>{children}</SessionContext.Provider>
    </RecoveryContext.Provider>
  );
}
export const useSessionUser = () => useContext(SessionContext);

export const useRecoverySession = () => useContext(RecoveryContext);
