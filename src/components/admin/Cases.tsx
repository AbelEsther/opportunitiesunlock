import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { useState, type FormEvent } from "react";

import { FormError } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { Lines, ReplyForm } from "@/components/site/Conversation";
import {
  Mailbox,
  PaneBody,
  PaneHead,
  smallButton,
  useOpenMail,
  type MailItem,
} from "@/components/site/Mailbox";
import { Loading } from "@/components/study/StudyPage";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { matches } from "@/components/admin/SearchBox";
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
  /** Sent without logging in, and matched to this account by its email. From docs/database/link-messages.sql. */
  linked?: boolean;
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

const place = (item: Case) =>
  item.source === "message"
    ? "Contact page"
    : item.quiz_id
      ? "Live quiz"
      : item.class_id
        ? "Live class"
        : "Classes, quizzes and chats";
const from = (item: Case) =>
  item.locked
    ? "Private concern"
    : (item.name ?? item.sender ?? (item.source === "message" ? "Visitor" : "Deleted account"));
const title = (item: Case) =>
  `${messageKinds[item.kind] ?? "Message"}${item.about ? `: ${item.about}` : ""}`;

const caseItem = (item: Case): MailItem => {
  const last = item.locked ? undefined : item.replies?.at(-1);
  return {
    id: item.id,
    name: from(item),
    about: title(item),
    preview: item.locked
      ? "Open it to read it. This is recorded."
      : last
        ? `${last.from_admin ? "You: " : ""}${last.body}`
        : item.body,
    at: last?.at ?? item.created_at,
    ...(item.status === "resolved"
      ? { flag: { text: "Resolved", tone: "plain" as const } }
      : item.urgent
        ? { flag: { text: "Read first", tone: "alert" as const } }
        : item.status === "in_progress"
          ? { flag: { text: "In progress", tone: "plain" as const } }
          : {}),
  };
};

/** Everything people have sent, with its history. Resolved items stay here. */
export function Cases({ tab }: { tab: CaseTab }) {
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("");
  const [open, setOpen] = useOpenMail();
  const query = useCases();
  const all = query.data ?? [];
  const chosen = all.find(({ id }) => id === open);
  const kinds = [...new Set(all.map((item) => item.kind))];
  const shown = all
    .filter((item) => (tab === "all" || item.status === tab) && (!kind || item.kind === kind))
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
      <p className="mb-5 mt-2 max-w-3xl">
        From the contact page, and concerns from live classes, live quizzes and chats. We do not
        email you about them, so check often.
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
        <Mailbox
          label="Messages"
          items={shown.map(caseItem)}
          open={open}
          onOpen={setOpen}
          search={{ label: "Search words, notes or email", value: search, onChange: setSearch }}
          empty="Nothing here."
          filters={
            <>
              <nav className="flex flex-wrap gap-1.5" aria-label="Show">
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
                      "inline-flex min-h-9 items-center whitespace-nowrap rounded-full px-3 text-[0.9375rem] font-semibold",
                      tab === name
                        ? "bg-foreground text-background"
                        : "bg-tint hover:bg-tint-strong",
                    )}
                  >
                    {`${name === "all" ? "All" : statusName[name]} (${name === "all" ? all.length : all.filter(({ status }) => status === name).length})`}
                  </Link>
                ))}
              </nav>
              {kinds.length > 1 ? (
                <select
                  aria-label="Kind of message"
                  className="min-h-11 w-full rounded-full border bg-background px-4"
                  value={kind}
                  onChange={(event) => setKind(event.target.value)}
                >
                  <option value="">All kinds</option>
                  {kinds.map((name) => (
                    <option key={name} value={name}>
                      {messageKinds[name] ?? "Message"}
                    </option>
                  ))}
                </select>
              ) : null}
            </>
          }
        >
          {chosen ? (
            <CasePane key={chosen.id} listed={chosen} onBack={() => setOpen(null)} />
          ) : null}
        </Mailbox>
      )}
    </section>
  );
}

function CasePane({ listed, onBack }: { listed: Case; onBack: () => void }) {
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
  const link = smallButton();
  return (
    <>
      <PaneHead
        name={from(item)}
        about={[
          title(item),
          place(item),
          item.role ? kindName[item.role] : "",
          item.locked || item.sender === from(item) ? "" : item.sender,
        ]
          .filter(Boolean)
          .join(" · ")}
        onBack={onBack}
        actions={
          item.status === "resolved" ? (
            <button
              type="button"
              disabled={busy}
              className={link}
              onClick={() => void save("in_progress")}
            >
              Open it again
            </button>
          ) : (
            <>
              {item.status === "new" ? (
                <button
                  type="button"
                  disabled={busy}
                  className={link}
                  onClick={() => void save("in_progress")}
                >
                  Start work on it
                </button>
              ) : null}
              <button
                type="button"
                disabled={busy}
                className={smallButton("cta")}
                onClick={() => void save("resolved")}
              >
                Mark as resolved
              </button>
            </>
          )
        }
      />
      <PaneBody {...(item.replies?.length ? { last: item.replies.at(-1)!.id } : {})}>
        <FormError>{error}</FormError>
        {item.locked ? (
          <div className="rounded-2xl border bg-background px-5 py-4">
            <p>
              This is private. Open it only if you are dealing with it: each opening is recorded.
            </p>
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
          <>
            <Lines
              lines={[
                {
                  id: "first",
                  mine: false,
                  who: from(item),
                  body: item.body,
                  at: item.created_at,
                },
              ]}
            />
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
            {item.class_id || item.quiz_id ? (
              <p className="flex flex-wrap gap-2">
                {item.class_id ? (
                  <Link to="/live-classes/$id" params={{ id: item.class_id }} className={link}>
                    Open the class
                  </Link>
                ) : null}
                {item.quiz_id ? (
                  <Link to="/live-quizzes/$id" params={{ id: item.quiz_id }} className={link}>
                    Open the quiz
                  </Link>
                ) : null}
              </p>
            ) : null}
          </>
        )}
        <details className="group rounded-2xl border bg-background">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 font-semibold hover:bg-tint [&::-webkit-details-marker]:hidden">
            Tracking and private notes
            <ChevronDown
              className="size-5 transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <div className="grid gap-4 border-t p-4">
            {item.locked ? null : <History item={item} />}
            <form
              className="flex flex-wrap items-end gap-2"
              onSubmit={(event: FormEvent) => {
                event.preventDefault();
                if (note.trim()) void save();
              }}
            >
              <label className="min-w-0 flex-1 basis-60 font-semibold">
                Add a private note
                <input
                  className="mt-1 min-h-11 w-full rounded-xl border-2 border-input bg-background px-4 font-normal"
                  placeholder="What did you do about it?"
                  maxLength={1000}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </label>
              <button
                type="submit"
                disabled={busy || !note.trim()}
                className={cn(link, "disabled:opacity-50")}
              >
                Save the note
              </button>
            </form>
          </div>
        </details>
      </PaneBody>
      {item.locked ? null : item.can_reply ? (
        <ReplyForm
          admin
          source={item.source}
          id={item.id}
          label={`Reply to ${item.name ?? item.sender ?? "them"}`}
          note={
            item.linked
              ? "They sent this before logging in, and we matched it by their email. Your reply goes to Messages on their dashboard, and they can write back."
              : "They will see it under Messages on their dashboard, and can write back."
          }
          onSent={refresh}
        />
      ) : (
        <div className="flex shrink-0 flex-wrap items-center gap-3 border-t p-4">
          {item.sender ? (
            <>
              <a
                href={`mailto:${encodeURIComponent(item.sender)}?subject=${encodeURIComponent(`Your message to ${site.name}`)}&body=${encodeURIComponent(`\n\nYou wrote:\n${item.body.slice(0, 600)}`)}`}
                className={smallButton("cta")}
              >
                Reply by email
              </a>
              <p className="text-sm text-muted-foreground">This opens your own email app.</p>
            </>
          ) : (
            <p className="text-muted-foreground">There is no way to reply to this one.</p>
          )}
        </div>
      )}
    </>
  );
}

const did: Record<Status, string> = {
  new: "Marked as new",
  in_progress: "Marked as in progress",
  resolved: "Marked as resolved",
};

function History({ item }: { item: Case }) {
  return (
    <div>
      <ol className="grid gap-2">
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
