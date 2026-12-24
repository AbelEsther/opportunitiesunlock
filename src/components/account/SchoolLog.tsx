import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { requestDays, requestState } from "@/components/admin/Activity";
import { LogLines } from "@/components/admin/LogLines";
import { TextArea } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { friendly } from "@/lib/account/details";
import { change } from "@/lib/account/groups";
import { LOG_REQUESTS, readRequestLines, useLogRequests } from "@/lib/account/log";
import { isMissing } from "@/lib/live/api";
import { wat, watDate } from "@/lib/live/time";
import { site } from "@/lib/site";

import { Field, FormError } from "./fields";

/** A school or organisation asks us for the activity in its own group, and reads it here once we approve. */
export function SchoolLog({ who }: { who: string }) {
  const queries = useQueryClient();
  const query = useLogRequests(who);
  const today = watDate(new Date().toISOString());
  const [from, setFrom] = useState("");
  const [to, setTo] = useState(today);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const result = await change("ask_for_log", { p_from: from, p_to: to, p_reason: reason });
    if (result.error) setError(friendly(result.error));
    else setReason("");
    await queries.invalidateQueries({ queryKey: LOG_REQUESTS });
    setBusy(false);
  };
  const waiting = query.data?.some(({ decided_at }) => !decided_at);
  return (
    <section aria-labelledby="log" className="max-w-3xl">
      <h2 id="log" className="text-3xl font-bold">
        Activity log
      </h2>
      <p className="mb-6 mt-2 text-lg">
        {site.owner} keeps a record of important changes in your group, such as who joined and who
        was given which mentor. Ask to see it, and one of our administrators will answer.
      </p>
      {query.isError ? (
        <p className="text-lg">
          {isMissing(query.error)
            ? "This will open soon."
            : "We could not load this. Check your connection."}
        </p>
      ) : !query.data ? (
        <Loading />
      ) : (
        <>
          {waiting ? null : (
            <form
              className="grid gap-5 rounded-2xl bg-tint p-5"
              onSubmit={(event) => void submit(event)}
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="From"
                  type="date"
                  required
                  max={to || today}
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                />
                <Field
                  label="To"
                  type="date"
                  required
                  max={today}
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                />
              </div>
              <TextArea
                label="Why do you need it?"
                required
                minLength={5}
                maxLength={500}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
              <button
                type="submit"
                disabled={busy}
                className={buttonClass("cta", "justify-self-start disabled:opacity-60")}
              >
                {busy ? "Sending…" : "Ask for the log"}
              </button>
            </form>
          )}
          <FormError>{error}</FormError>
          {query.data.length ? (
            <ul className="mt-8 divide-y border-y">
              {query.data.map((row) => (
                <li key={row.id} className="py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 basis-60">
                      <p className="text-lg font-semibold">{requestDays(row)}</p>
                      <p className="break-words text-muted-foreground">
                        {requestState(row)}. Asked {wat(row.created_at)}.
                        {row.open && row.expires_at
                          ? ` You can read it until ${wat(row.expires_at)}.`
                          : ""}
                        {row.note ? ` ${row.note}` : ""}
                      </p>
                    </div>
                    {row.open ? (
                      <button
                        type="button"
                        aria-expanded={open === row.id}
                        className={buttonClass("outline", "min-h-11")}
                        onClick={() => setOpen(open === row.id ? null : row.id)}
                      >
                        {open === row.id ? "Close" : "Read it"}
                      </button>
                    ) : null}
                  </div>
                  {row.open && open === row.id ? (
                    <div className="mt-5">
                      <LogLines
                        name={["account", "log-request", row.id]}
                        read={(before) => readRequestLines(row.id, before)}
                      />
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}
    </section>
  );
}
