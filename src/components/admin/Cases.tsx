import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { FormError } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { Lines, ReplyForm } from "@/components/site/Conversation";
import { Loading } from "@/components/study/StudyPage";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { matches, SearchBox } from "@/components/admin/SearchBox";
import { caseTabs, type CaseTab } from "@/lib/account/admin-sections";
import { supabase } from "@/integrations/supabase/client";
import { friendly } from "@/lib/account/details";
import { kindName, type Kind } from "@/lib/account/kind";
import { messageKinds, type MessageSource } from "@/lib/account/messages";
import { wat } from "@/lib/live/time";
import { site } from "@/lib/site";
import { call } from "@/lib/study/sync";
import { cn } from "@/lib/utils";

type Status = "new" | "in_progress" | "resolved";
type Case = {
  source: MessageSource;
  id: string;
  kind: string;
  status: Status;
  urgent: boolean;
  body: string;
  sender: string | null;
  name?: string | null;
  created_at: string;
  pictures: number;
  class_id?: string | null;
  quiz_id?: string | null;
  question?: number | null;
  about?: string | null;
  /** A concern. Its words are sent only when an administrator opens it, and that is recorded. */
  locked?: boolean;
  /** These three are missing until docs/database/message-replies.sql is applied. */
  role?: Kind | null;
  can_reply?: boolean;
  replies?: {
    id: number;
    from_admin: boolean;
    body: string;
    at: string;
    by: string | null;
    read_at: string | null;
  }[];
  events: {
    id: number;
    status: Status | null;
    note: string | null;
    by: string | null;
    at: string;
  }[];
};

const KEY = ["admin", "cases"];
const statusName: Record<Status, string> = {
  new: "New",
  in_progress: "In progress",
  resolved: "Resolved",
};
/** The contact form and the "report" buttons in live classes and quizzes, in one list. */
const useCases = () =>
  useQuery({
    queryKey: KEY,
    refetchInterval: 60_000,
    retry: 1,
    queryFn: async () => {
      const lists = await Promise.all(
        (["message", "report"] as const).map(async (source) =>
          (await call<Omit<Case, "source">[]>("admin_list_cases", { p_source: source })).map(
            (item): Case => ({ ...item, source }),
          ),
        ),
      );
      return lists.flat().sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
  });

/** For the overview. Undefined until the list has loaded, so it never shows a wrong number. */
export function useCaseCounts() {
  const { data } = useCases();
  if (!data) return undefined;
  const count = (status: Status) => data.filter((item) => item.status === status).length;
  return {
    new: count("new"),
    in_progress: count("in_progress"),
    resolved: count("resolved"),
  };
}

/** Everything people have sent, with its history. Resolved items stay here. */
export function Cases({ tab }: { tab: CaseTab }) {
  const [search, setSearch] = useState("");
  const query = useCases();
  const all = query.data ?? [];
  const shown = all
    .filter((item) => tab === "all" || item.status === tab)
    .filter((item) =>
      matches(search, [
        item.body,
        item.sender,
        item.name,
        item.about,
        ...item.events.map(({ note }) => note),
        ...(item.replies ?? []).map(({ body }) => body),
      ]),
    )
    // Concerns first while they are open. Otherwise the newest is at the top.
    .sort((a, b) => Number(b.urgent && tab !== "all") - Number(a.urgent && tab !== "all"));

  return (
    <section aria-labelledby="cases">
      <h2 id="cases" className="text-3xl font-bold">
        Message report
      </h2>
      <p className="mt-2 max-w-2xl text-lg">
        Everything sent from the contact page, and concerns from live classes, live quizzes and
        chats. They appear only here: we do not email you about them, so check often. You can answer
        students, mentors and schools here. Answer everyone else by email.
      </p>
      {query.isError ? (
        <p className="mt-6 text-lg">
          {(query.error as { code?: string }).code === "PGRST202"
            ? "Tracking is not switched on yet. Your messages are safe. Ask Lovable to apply docs/database/report-tracking.sql, and they will appear here."
            : "We could not load these. Check your connection."}
        </p>
      ) : !query.data ? (
        <Loading />
      ) : (
        <>
          <nav className="mb-6 mt-6 flex flex-wrap gap-2" aria-label="Show">
            {caseTabs.map((name) => (
              <Link
                key={name}
                to="/admin"
                search={{
                  section: "messages",
                  ...(name === "new" ? {} : { show: name }),
                }}
                resetScroll={false}
                aria-current={tab === name ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-full border-2 border-foreground px-4 font-semibold",
                  tab === name ? "bg-foreground text-background" : "hover:bg-secondary",
                )}
              >
                {`${name === "all" ? "All" : statusName[name]} (${name === "all" ? all.length : all.filter(({ status }) => status === name).length})`}
              </Link>
            ))}
          </nav>
          <SearchBox
            label="Search messages"
            placeholder="Words, notes or email"
            value={search}
            onChange={setSearch}
          />
          {shown.length ? (
            <ul className="mt-6 max-w-3xl divide-y border-y">
              {shown.map((item) => (
                <CaseRow key={item.id} listed={item} />
              ))}
            </ul>
          ) : (
            <p className="mt-6 text-lg">Nothing here.</p>
          )}
        </>
      )}
    </section>
  );
}

function CaseRow({ listed }: { listed: Case }) {
  const [open, setOpen] = useState(false);
  const opened = useQuery({
    queryKey: [...KEY, "open", listed.id],
    enabled: open,
    retry: false,
    queryFn: () => call<Case>("admin_open_case", { p_source: listed.source, p_id: listed.id }),
  });
  const item: Case =
    listed.locked && opened.data ? { ...opened.data, source: listed.source } : listed;
  const queries = useQueryClient();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const refresh = async () => {
    await queries.invalidateQueries({ queryKey: KEY });
    await queries.invalidateQueries({ queryKey: ["live"] });
  };
  const save = async (status?: Status) => {
    setBusy(true);
    setError("");
    try {
      await call("admin_track_case", {
        p_source: item.source,
        p_id: item.id,
        ...(status ? { p_status: status } : {}),
        ...(note.trim() ? { p_note: note.trim() } : {}),
      });
      setNote("");
      await refresh();
    } catch (problem) {
      setError(friendly(problem as Error));
    }
    setBusy(false);
  };
  return (
    <li className="grid gap-3 py-6">
      <p className="flex flex-wrap items-center gap-2 text-lg font-bold">
        <span className="break-words">
          {messageKinds[item.kind] ?? "Message"}
          {item.about ? `: ${item.about}` : ""}
        </span>
        <span className="rounded-full bg-secondary px-3 py-0.5 text-sm font-semibold">
          {statusName[item.status]}
        </span>
        <span className="rounded-full border px-3 py-0.5 text-sm font-semibold">
          {item.source === "message"
            ? "Contact page"
            : item.quiz_id
              ? "Live quiz"
              : item.class_id
                ? "Live class"
                : "Classes, quizzes and chats"}
        </span>
        {item.urgent && item.status !== "resolved" ? (
          <span className="rounded-full bg-destructive px-3 py-0.5 text-sm text-destructive-foreground">
            Read first
          </span>
        ) : null}
      </p>
      {item.locked ? (
        <div className="rounded-2xl bg-tint px-5 py-4">
          <p>This is private. Open it only if you are dealing with it: each opening is recorded.</p>
          <button
            type="button"
            disabled={open && opened.isFetching}
            className={buttonClass("cta", "mt-3 min-h-11")}
            onClick={() => (open ? void opened.refetch() : setOpen(true))}
          >
            {open && opened.isFetching ? "Opening…" : "Open this concern"}
          </button>
          <FormError>
            {opened.isError ? "We could not open it. Check your connection and try again." : ""}
          </FormError>
        </div>
      ) : (
        <p className="whitespace-pre-line break-words text-lg">{item.body}</p>
      )}
      {item.pictures ? <Pictures id={item.id} count={item.pictures} /> : null}
      {item.replies?.length ? (
        <Lines
          lines={item.replies.map(({ id, from_admin, body, at, by, read_at }) => ({
            id,
            mine: from_admin,
            who: from_admin
              ? `${by ?? "An administrator"}${read_at ? " (they have read it)" : ""}`
              : (item.name ?? "They"),
            body,
            at,
          }))}
        />
      ) : null}
      {item.can_reply && !item.locked ? (
        <ReplyForm
          admin
          source={item.source}
          id={item.id}
          label={`Reply to ${item.name ?? item.sender ?? "them"}`}
          hint="They will see it under Messages on their dashboard, and can write back."
          onSent={refresh}
        />
      ) : null}
      {item.locked ? null : <History item={item} />}
      <form
        className="grid gap-3"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          if (note.trim()) void save();
        }}
      >
        <label className="font-semibold">
          Add a private note (optional)
          <input
            className="mt-2 min-h-12 w-full rounded-xl border-2 border-input bg-background px-4 font-normal"
            placeholder="What did you do about it?"
            maxLength={1000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
        <div className="flex flex-wrap gap-3">
          {item.status === "resolved" ? (
            <button
              type="button"
              disabled={busy}
              className={buttonClass("outline", "min-h-11")}
              onClick={() => void save("in_progress")}
            >
              Open it again
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={busy}
                className={buttonClass("cta", "min-h-11")}
                onClick={() => void save("resolved")}
              >
                Mark as resolved
              </button>
              {item.status === "new" ? (
                <button
                  type="button"
                  disabled={busy}
                  className={buttonClass("outline", "min-h-11")}
                  onClick={() => void save("in_progress")}
                >
                  Start work on it
                </button>
              ) : null}
            </>
          )}
          {note.trim() ? (
            <button type="submit" disabled={busy} className={buttonClass("outline", "min-h-11")}>
              Save the note only
            </button>
          ) : null}
          {item.sender && !item.can_reply ? (
            <a
              href={`mailto:${encodeURIComponent(item.sender)}?subject=${encodeURIComponent(`Your message to ${site.name}`)}&body=${encodeURIComponent(`\n\nYou wrote:\n${item.body.slice(0, 600)}`)}`}
              className={buttonClass("outline", "min-h-11")}
            >
              Reply by email
            </a>
          ) : null}
          {item.class_id ? (
            <Link
              to="/live-classes/$id"
              params={{ id: item.class_id }}
              className={buttonClass("outline", "min-h-11")}
            >
              Open the class
            </Link>
          ) : null}
          {item.quiz_id ? (
            <Link
              to="/live-quizzes/$id"
              params={{ id: item.quiz_id }}
              className={buttonClass("outline", "min-h-11")}
            >
              Open the quiz
            </Link>
          ) : null}
        </div>
        <FormError>{error}</FormError>
      </form>
    </li>
  );
}

const did: Record<Status, string> = {
  new: "Marked as new",
  in_progress: "Marked as in progress",
  resolved: "Marked as resolved",
};

function History({ item }: { item: Case }) {
  return (
    <div className="rounded-2xl bg-tint px-5 py-4">
      <p className="font-semibold">Tracking</p>
      <ol className="mt-2 grid gap-2">
        <li className="break-words">
          Received {wat(item.created_at)} from {item.name ? `${item.name}, ` : ""}
          {item.role ? `${kindName[item.role]}, ` : ""}
          {item.sender ??
            (item.source === "message" ? "someone who left no email address" : "a deleted account")}
        </li>
        {item.events.map(({ id, status, note, by, at }) => (
          <li key={id} className="break-words">
            {status ? did[status] : "Note added"} {wat(at)}
            {by ? ` by ${by}` : ""}
            {note ? <span className="block whitespace-pre-line pl-4">“{note}”</span> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** In docs/database/report-pictures.sql, and not yet in the generated types. */
const pictureTable = supabase as unknown as {
  from: (table: string) => {
    select: (columns: string) => {
      eq: (
        column: string,
        value: string,
      ) => {
        order: (column: string) => PromiseLike<{
          data: { id: string; picture: string }[] | null;
          error: Error | null;
        }>;
      };
    };
  };
};

/** Loaded only when asked for, because pictures are large. */
function Pictures({ id, count }: { id: string; count: number }) {
  const [open, setOpen] = useState(false);
  const query = useQuery({
    queryKey: ["admin", "pictures", id],
    enabled: open,
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await pictureTable
        .from("report_pictures")
        .select("id, picture")
        .eq("report_id", id)
        .order("position");
      if (error) throw error;
      return data ?? [];
    },
  });
  if (!open || query.isError)
    return (
      <div>
        {query.isError ? <p>We could not load the pictures.</p> : null}
        <button
          type="button"
          className="min-h-11 font-semibold text-primary underline underline-offset-4"
          onClick={() => (open ? void query.refetch() : setOpen(true))}
        >
          {query.isError ? "Try again" : `Show ${count} ${count === 1 ? "picture" : "pictures"}`}
        </button>
      </div>
    );
  if (!query.data) return <p role="status">Loading pictures…</p>;
  return (
    <ul className="flex flex-wrap gap-3">
      {query.data.map(({ id, picture }, index) => (
        <li key={id}>
          <Dialog>
            <DialogTrigger className="rounded-xl" aria-label={`Open picture ${index + 1}`}>
              <img
                src={picture}
                alt=""
                className="h-32 w-32 rounded-xl border object-cover hover:border-foreground"
              />
            </DialogTrigger>
            <DialogContent className="max-h-[92dvh] max-w-4xl overflow-auto">
              <DialogTitle>Picture {index + 1}</DialogTitle>
              <DialogDescription className="sr-only">Sent with this message.</DialogDescription>
              <img src={picture} alt={`Picture ${index + 1} sent with this message`} />
            </DialogContent>
          </Dialog>
        </li>
      ))}
    </ul>
  );
}
