import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { FormError } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { supabase } from "@/integrations/supabase/client";
import type { Enums } from "@/integrations/supabase/types";
import { friendly } from "@/lib/account/details";
import { wat } from "@/lib/live/time";
import { site } from "@/lib/site";

const names: Record<Enums<"report_type">, string> = {
  concern_about_person: "Concern about a person",
  wrong_question: "Wrong question",
  technical_problem: "Technical problem",
  something_else: "Question",
};
const KEY = ["admin", "messages"];

/** How many messages nobody has finished with yet. */
export function useMessagesWaiting() {
  const query = useQuery({
    queryKey: [...KEY, "count"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("reports")
        .select("id", { count: "exact", head: true })
        .neq("status", "resolved");
      if (error) throw error;
      return count ?? 0;
    },
  });
  return query.data ?? 0;
}

/** Messages from the form on the contact page. Concerns about a person come first. */
export function ContactMessages() {
  const queries = useQueryClient();
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const query = useQuery({
    queryKey: [...KEY, done],
    refetchInterval: 60_000,
    queryFn: async () => {
      const all = supabase.from("reports").select("*");
      const { data, error } = await (
        done ? all.eq("status", "resolved") : all.neq("status", "resolved")
      )
        .order("urgent", { ascending: false })
        .order("created_at", { ascending: !done })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });
  const setStatus = async (id: string, status: Enums<"report_status">) => {
    setError("");
    const result = await supabase.from("reports").update({ status }).eq("id", id);
    if (result.error) return setError(friendly(result.error));
    return queries.invalidateQueries({ queryKey: KEY });
  };
  return (
    <section aria-labelledby="messages">
      <h2 id="messages" className="text-3xl font-bold">
        {done ? "Finished messages" : "Messages"} ({query.data?.length ?? 0})
      </h2>
      <p className="mt-2 max-w-2xl text-lg">
        These come from the form on the contact page. They appear only here: we do not email you
        about them, so check often.
      </p>
      <button
        type="button"
        className="mt-2 min-h-11 font-semibold text-primary underline underline-offset-4"
        onClick={() => setDone(!done)}
      >
        {done ? "Show new messages" : "Show finished messages"}
      </button>
      <FormError>{error}</FormError>
      {query.isError ? (
        <p className="mt-4 text-lg">We could not load the messages. Check your connection.</p>
      ) : !query.data ? (
        <Loading />
      ) : query.data.length ? (
        <ul className="mt-4 max-w-3xl divide-y border-y">
          {query.data.map((item) => (
            <li key={item.id} className="grid gap-2 py-5">
              <p className="font-bold">
                {names[item.type]}
                {item.urgent ? (
                  <span className="ml-2 inline-block rounded-full bg-destructive px-3 py-0.5 text-sm text-destructive-foreground">
                    Read first
                  </span>
                ) : null}
              </p>
              <p className="whitespace-pre-line break-words text-lg">{item.message}</p>
              <p className="break-words text-muted-foreground">
                {wat(item.created_at)}. {item.email ?? "No email address, so you cannot reply"}.
              </p>
              <div className="flex flex-wrap gap-3">
                {item.email ? (
                  <a
                    href={`mailto:${encodeURIComponent(item.email)}?subject=${encodeURIComponent(`Your message to ${site.name}`)}`}
                    className={buttonClass("outline", "min-h-11")}
                  >
                    Reply by email
                  </a>
                ) : null}
                <button
                  type="button"
                  className={buttonClass(done ? "outline" : "cta", "min-h-11")}
                  onClick={() => void setStatus(item.id, done ? "new" : "resolved")}
                >
                  {done ? "Open it again" : "Mark as finished"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-lg">Nothing here.</p>
      )}
    </section>
  );
}
