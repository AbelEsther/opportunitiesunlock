import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { Confirm } from "@/components/live/Confirm";
import { TextArea } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { Lines } from "@/components/site/Conversation";
import { Loading } from "@/components/study/StudyPage";
import {
  chatsKey,
  reportChat,
  sendChat,
  stopChat,
  useChat,
  useChats,
  useContacts,
  useGroups,
  type ChatRow,
  type ContactKind,
} from "@/lib/account/chats";
import { friendly } from "@/lib/account/details";
import { wat } from "@/lib/live/time";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

import { Field, FormError, SelectField } from "./fields";

/** Who is looking. `grouped` is true for someone in a school or organisation, not in Opportunities Unlock. */
export type ChatSide = "student" | "mentor" | "school" | "admin";

const kindText = {
  student: "Student",
  mentor: "Mentor",
  school: "Admin",
  admin: "Administrator",
  team: "The team that runs this site",
};
const LENGTH = 2000;

export function Chats({
  who,
  side,
  grouped = false,
}: {
  who: string;
  side: ChatSide;
  grouped?: boolean;
}) {
  const queries = useQueryClient();
  const query = useChats(who);
  const [open, setOpen] = useState<string | "new" | null>(null);
  const refresh = () => queries.invalidateQueries({ queryKey: chatsKey });
  if (query.isPending) return <Loading />;
  if (query.isError)
    return <p className="text-lg">We could not load your chats. Check your connection.</p>;
  const rows = query.data;
  if (!rows)
    return (
      <p className="max-w-2xl text-lg">
        {side === "student"
          ? "You can message people once your account is approved and we have any consent you need."
          : "Chats are not open for this account yet."}
      </p>
    );
  const row = rows.find(({ id }) => id === open);
  if (row)
    return (
      <Chat key={row.id} row={row} side={side} grouped={grouped} onBack={() => setOpen(null)} />
    );
  if (open === "new")
    return (
      <NewChat
        side={side}
        grouped={grouped}
        onBack={() => setOpen(null)}
        onSent={async (id) => {
          await refresh();
          setOpen(id);
        }}
      />
    );
  return (
    <div className="grid max-w-3xl gap-6">
      <button
        type="button"
        className={buttonClass("cta", "justify-self-start")}
        onClick={() => setOpen("new")}
      >
        New message
      </button>
      {rows.length ? (
        <ul className="divide-y border-y">
          {rows.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="flex w-full items-start justify-between gap-4 px-2 py-4 text-left hover:bg-secondary"
                onClick={() => setOpen(item.id)}
              >
                <span className="min-w-0">
                  <span className="block break-words text-lg font-semibold">{item.name}</span>
                  <span className="block text-sm text-muted-foreground">
                    {[item.kind ? kindText[item.kind] : "", item.group, wat(item.last_at)]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                  <span className={cn("mt-1 block truncate", item.unread > 0 && "font-semibold")}>
                    {item.last}
                  </span>
                </span>
                {item.unread ? (
                  <span className="shrink-0 rounded-full bg-cta px-2.5 text-sm font-bold text-cta-foreground">
                    {item.unread}
                    <span className="sr-only"> new</span>
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-lg">No chats yet.</p>
      )}
    </div>
  );
}

function Back({ onBack }: { onBack: () => void }) {
  return (
    <button
      type="button"
      className="inline-flex min-h-11 items-center gap-2 justify-self-start font-semibold text-primary"
      onClick={onBack}
    >
      <ArrowLeft className="size-5" aria-hidden="true" />
      All chats
    </button>
  );
}

/** Shown wherever someone writes, so that nobody thinks a chat is private. */
function Rules({ side, grouped }: { side: ChatSide; grouped: boolean }) {
  if (side === "admin") return null;
  return (
    <p className="rounded-2xl bg-tint px-4 py-3">
      {grouped
        ? `The admins of your school or organisation, and ${site.owner} administrators, can read chats, to keep students safe.`
        : `${site.owner} administrators can read chats, to keep students safe.`}
      {side === "school" ? "" : " You cannot send phone numbers, emails or links."}
    </p>
  );
}

function useSend(onSent: (id: string) => Promise<unknown>) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const send = async (chat: string | null, to: string | null) => {
    if (!body.trim()) return setError("Write your message first.");
    setBusy(true);
    setError("");
    try {
      const id = await sendChat(chat, to, body);
      setBody("");
      await onSent(id);
    } catch (problem) {
      setError(friendly(problem as Error));
    }
    return setBusy(false);
  };
  return { body, setBody, busy, error, setError, send };
}

function Chat({
  row,
  side,
  grouped,
  onBack,
}: {
  row: ChatRow;
  side: ChatSide;
  grouped: boolean;
  onBack: () => void;
}) {
  const queries = useQueryClient();
  const query = useChat(row.id);
  const refresh = () => queries.invalidateQueries({ queryKey: chatsKey });
  const { body, setBody, busy, error, setError, send } = useSend(refresh);
  const end = useRef<HTMLDivElement>(null);
  const last = query.data?.at(-1)?.id;
  const { unread } = row;

  useEffect(() => {
    if (last) end.current?.scrollIntoView({ block: "nearest" });
  }, [last]);
  useEffect(() => {
    // Opening it marked it as read, so the numbers in the menu can go.
    if (last && unread)
      void queries.invalidateQueries({ queryKey: chatsKey, refetchType: "active" });
    // Only when a new message arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last]);

  const stop = (on: boolean) =>
    void stopChat(row.id, on).then(refresh, (problem) => setError(friendly(problem as Error)));
  return (
    <section aria-labelledby="chat" className="grid max-w-3xl gap-5">
      <Back onBack={onBack} />
      <div>
        <h3 id="chat" className="break-words text-2xl font-bold">
          {row.name}
        </h3>
        <p className="text-muted-foreground">
          {[row.kind ? kindText[row.kind] : "", row.group].filter(Boolean).join(", ")}
        </p>
      </div>
      <Rules side={side} grouped={grouped} />
      {query.isError ? (
        <p>We could not load this chat. Check your connection.</p>
      ) : !query.data ? (
        <Loading />
      ) : (
        <div className="max-h-[60dvh] overflow-y-auto rounded-2xl border p-4" tabIndex={0}>
          <Lines
            lines={query.data.map(({ id, body, at, mine, by }) => ({
              id,
              mine,
              who: mine ? (by ?? "You") : row.name,
              body,
              at,
            }))}
          />
          <div ref={end} />
        </div>
      )}
      {row.can_send ? (
        <form
          className="grid gap-3"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            void send(row.id, null);
          }}
        >
          <TextArea
            label="Your message"
            rows={3}
            maxLength={LENGTH}
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
          <button
            type="submit"
            disabled={busy}
            className={buttonClass("cta", "justify-self-start disabled:opacity-60")}
          >
            {busy ? "Sending…" : "Send"}
          </button>
        </form>
      ) : (
        <p className="font-semibold">
          {row.stopped === "me"
            ? "You stopped this chat. Neither of you can write."
            : row.stopped === "them"
              ? "This chat has been stopped."
              : "You can read this chat, but you are not in the same group now, so neither of you can write."}
        </p>
      )}
      <FormError>{error}</FormError>
      {row.team || side === "admin" ? null : (
        <div className="flex flex-wrap items-start gap-3">
          {row.stopped === "me" ? (
            <button type="button" className={buttonClass("outline")} onClick={() => stop(false)}>
              Start this chat again
            </button>
          ) : row.stopped === null ? (
            <Confirm
              label="Stop this chat"
              title={`Stop your chat with ${row.name}?`}
              text="Neither of you will be able to write. You can start it again later. They will see that it was stopped."
              yes="Stop it"
              onYes={() => stop(true)}
            />
          ) : null}
          <Report id={row.id} />
        </div>
      )}
    </section>
  );
}

function Report({ id }: { id: string }) {
  const [state, setState] = useState<"closed" | "open" | "busy" | "sent">("closed");
  const [error, setError] = useState("");
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get("text"));
    setState("busy");
    setError("");
    try {
      await reportChat(id, text);
      setState("sent");
    } catch (problem) {
      setError(friendly(problem as Error));
      setState("open");
    }
  };
  if (state === "sent")
    return (
      <p role="status" className="basis-full font-semibold">
        Thank you. {site.owner} administrators will see your report when they log in, and can read
        this chat.
      </p>
    );
  if (state === "closed")
    return (
      <button type="button" className={buttonClass("outline")} onClick={() => setState("open")}>
        Report a concern
      </button>
    );
  return (
    <form className="grid basis-full gap-3" onSubmit={(event) => void submit(event)}>
      <TextArea
        name="text"
        label="What is wrong?"
        hint={`Only ${site.owner} administrators see this. The other person is not told.`}
        required
        minLength={5}
        maxLength={1800}
        autoFocus
      />
      <FormError>{error}</FormError>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={state === "busy"} className={buttonClass("cta")}>
          {state === "busy" ? "Sending…" : "Send to administrators"}
        </button>
        <button type="button" className={buttonClass("outline")} onClick={() => setState("closed")}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** First the kind of person, then the name. Administrators choose the group before both. */
function NewChat({
  side,
  grouped,
  onBack,
  onSent,
}: {
  side: ChatSide;
  grouped: boolean;
  onBack: () => void;
  onSent: (id: string) => Promise<unknown>;
}) {
  const admin = side === "admin";
  const [group, setGroup] = useState("");
  const [kind, setKind] = useState<ContactKind | "">("");
  const [person, setPerson] = useState("");
  const [find, setFind] = useState("");
  const groups = useGroups(admin);
  const inSchool = admin ? group !== "" : grouped;
  const contacts = useContacts(kind, group || null);
  const { body, setBody, busy, error, setError, send } = useSend(onSent);
  // Opportunities Unlock has no names to show: any administrator can answer.
  const team = !admin && kind === "admin" && (!grouped || side === "school");
  const people = contacts.data ?? [];
  const shown = people.filter(
    ({ id, name }) => id === person || name.toLowerCase().includes(find.trim().toLowerCase()),
  );
  const TEAM = "team";
  const choices = [...(team ? [{ id: TEAM, name: site.owner }] : []), ...shown];
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!person) return setError("Choose who to message.");
    return void send(null, person === TEAM ? null : person);
  };
  return (
    <section aria-labelledby="new-chat" className="grid max-w-xl gap-5">
      <Back onBack={onBack} />
      <h3 id="new-chat" className="text-2xl font-bold">
        New message
      </h3>
      <Rules side={side} grouped={grouped} />
      <form className="grid gap-5" onSubmit={submit}>
        {admin ? (
          <SelectField
            label="Group"
            value={group}
            onChange={(event) => {
              setGroup(event.target.value);
              setPerson("");
            }}
          >
            <option value="">{site.owner}</option>
            {groups.data?.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </SelectField>
        ) : null}
        <SelectField
          label="Who do you want to message?"
          required
          value={kind}
          onChange={(event) => {
            setKind(event.target.value as ContactKind | "");
            setPerson("");
            setFind("");
          }}
        >
          <option value="">Choose</option>
          <option value="admin">Admin</option>
          <option value="mentor">{inSchool ? "Teachers" : "Mentors"}</option>
          <option value="student">Students</option>
        </SelectField>
        {kind === "" ? null : contacts.isError ? (
          <p>We could not load the names. Check your connection.</p>
        ) : !contacts.data ? (
          <p role="status">Loading names…</p>
        ) : choices.length || find ? (
          <>
            {people.length > 12 ? (
              <Field
                label="Find a name (optional)"
                type="search"
                autoComplete="off"
                value={find}
                onChange={(event) => setFind(event.target.value)}
              />
            ) : null}
            <SelectField
              label={`Name (${choices.length})`}
              required
              value={person}
              onChange={(event) => {
                setError("");
                setPerson(event.target.value);
              }}
            >
              <option value="">Choose</option>
              {choices.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </SelectField>
          </>
        ) : (
          <p role="status">There is nobody here to message yet.</p>
        )}
        <TextArea
          label="Your message"
          rows={4}
          required
          maxLength={LENGTH}
          value={body}
          onChange={(event) => setBody(event.target.value)}
        />
        <FormError>{error}</FormError>
        <button
          type="submit"
          disabled={busy}
          className={buttonClass("cta", "justify-self-start disabled:opacity-60")}
        >
          {busy ? "Sending…" : "Send"}
        </button>
      </form>
    </section>
  );
}
