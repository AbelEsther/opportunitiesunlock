import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import { setLesson } from "@/lib/study/store";

export function useLogOut() {
  const queries = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    // The open lesson may hold the student's own notes, so it does not stay behind.
    setLesson(null);
    await queries.cancelQueries();
    queries.clear();
    await supabase.auth.signOut({ scope: "local" });
    await navigate({ to: "/login", replace: true });
  };
}
