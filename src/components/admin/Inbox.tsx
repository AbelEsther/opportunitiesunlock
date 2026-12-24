import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Chat, chatItem, NewChat } from "@/components/account/Chats";
import { Lines } from "@/components/site/Conversation";
import { Mailbox, PaneBody, PaneHead, smallButton, useOpenMail } from "@/components/site/Mailbox";
import { Loading } from "@/components/study/StudyPage";
import {
  chatsKey,
  readChat,
  useAllChats,
  useChats,
  type Overseer,
  type SeenChat,
} from "@/lib/account/chats";
import { isMissing } from "@/lib/live/api";
import { site } from "@/lib/site";

import { BoardState, plural } from "./board";
import { matches } from "./SearchBox";

/** Administrators write to anyone here. Any administrator can answer a chat with Opportunities Unlock. */
export function Inbox({ who }: { who: string }) {
  const queries = useQueryClient();
  const query = useChats(who);
  const [open, setOpen] = useOpenMail();
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("");
  const rows = query.data ?? [];
  const row = rows.find(({ id }) => id === open);
  const back = () => setOpen(null);
  const shown = rows.filter(
    (chat) =>
      (!group || chat.group === group) && matches(search, [chat.name, chat.group, chat.last]),
  );
  return (
    <section aria-labelledby="inbox">
      <h2 id="inbox" className="text-3xl font-bold">
        Messages
      </h2>
      <p className="mb-5 mt-2 max-w-3xl">
        Except to administrators and to students you mentor, your messages come from “{site.owner}”,
        and every administrator can read and answer them.
      </p>
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <p className="text-lg">We could not load your chats. Check your connection.</p>
      ) : !query.data ? (
        <p className="text-lg">Chats are not open for this account yet.</p>
      ) : (
        <Mailbox
          label="Chats"
          items={shown.map(chatItem)}
          open={open}
          onOpen={setOpen}
          search={{ label: "Search chats", value: search, onChange: setSearch }}
          empty="No chats yet."
          actions={
            <button
              type="button"
              className={smallButton("cta", "w-full")}
              onClick={() => setOpen("new")}
            >
              New message
            </button>
          }
          filters={
            <GroupFilter names={rows.map((r) => r.group)} value={group} onChange={setGroup} />
          }
        >
          {row ? (
            <Chat key={row.id} row={row} side="admin" grouped={false} onBack={back} />
          ) : open === "new" ? (
            <NewChat
              side="admin"
              grouped={false}
              onBack={back}
              onSent={async (id) => {
                await queries.invalidateQueries({ queryKey: chatsKey });
                setOpen(id);
              }}
            />
          ) : null}
        </Mailbox>
      )}
    </section>
  );
}

/** Only when there is more than one group to choose from. */
function GroupFilter({
  names,
  value,
  onChange,
}: {
  names: readonly (string | null)[];
  value: string;
  onChange: (value: string) => void;
}) {
  const groups = [...new Set(names.filter((name) => name !== null))].sort();
  if (groups.length < 2) return null;
  return (
    <select
      aria-label="Group"
      className="min-h-11 w-full rounded-full border bg-background px-4"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">All groups</option>
      {groups.map((name) => (
        <option key={name}>{name}</option>
      ))}
    </select>
  );
}

const kinds: Record<string, string> = { student: "student", mentor: "mentor", school: "admin" };

/** Every chat between two people. The words load only when one is opened, and that is recorded. */
export function Oversight({ by = "team" }: { by?: Overseer }) {
  const team = by === "team";
  const query = useAllChats(by);
  const [open, setOpen] = useOpenMail();
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("");
  const all = query.data ?? [];
  const chat = all.find(({ id }) => id === open);
  const shown = all.filter(
    (item) =>
      (!group || item.group === group) &&
      matches(search, [item.a, item.b, item.group, `chat ${item.number}`]),
  );
  return (
    <section aria-labelledby="chats">
      <h2 id="chats" className="text-3xl font-bold">
        {team ? "Everyone’s chats" : "Your group’s chats"}
      </h2>
      <p className="mb-5 mt-2 max-w-3xl">
        {team
          ? `Chats between students, mentors and the people who run a group, and their chats with ${site.owner}.`
          : "Chats between your students, teachers and admins, written while they were in your group. Your own chats are under Messages."}{" "}
        Open one only to keep someone safe: each time you open a chat between other people, it is
        recorded
        {team ? "" : `, and ${site.owner} can see the record`}.
      </p>
      {!query.data && isMissing(query.error) ? (
        <p className="text-lg">This will open soon.</p>
      ) : !query.data ? (
        <BoardState query={query} />
      ) : (
        <Mailbox
          label="Chats"
          items={shown.map((item) => ({
            id: item.id,
            name: `${item.a} and ${item.b}`,
            ...(team ? { about: item.group } : {}),
            preview: `Chat ${item.number}, ${plural(item.messages, "message")}`,
            at: item.last_at,
            ...(item.stopped ? { flag: { text: "Stopped", tone: "plain" as const } } : {}),
          }))}
          open={open}
          onOpen={setOpen}
          search={{ label: "Search by name or number", value: search, onChange: setSearch }}
          empty="No chats yet."
          placeholder="Choose a chat to read it here."
          filters={
            team ? (
              <GroupFilter names={all.map((c) => c.group)} value={group} onChange={setGroup} />
            ) : null
          }
        >
          {chat ? <Seen key={chat.id} chat={chat} by={by} onBack={() => setOpen(null)} /> : null}
        </Mailbox>
      )}
    </section>
  );
}

function Seen({ chat, by, onBack }: { chat: SeenChat; by: Overseer; onBack: () => void }) {
  const query = useQuery({
    queryKey: ["admin", "chats", by, "read", chat.id],
    retry: false,
    queryFn: () => readChat(by, chat.id),
  });
  const kind = (value: string | null) => (value ? ` (${kinds[value] ?? value})` : "");
  const last = query.data?.at(-1)?.id;
  return (
    <>
      <PaneHead
        name={`${chat.a}${kind(chat.a_kind)} and ${chat.b}${kind(chat.b_kind)}`}
        about={`Chat ${chat.number}, ${chat.group}${chat.stopped ? ". Stopped" : ""}`}
        onBack={onBack}
      />
      <PaneBody {...(last ? { last } : {})}>
        {query.isError ? (
          <p>We could not open it. Check your connection and try again.</p>
        ) : !query.data ? (
          <Loading />
        ) : (
          <Lines
            lines={query.data.map(({ id, body, at, who, first }) => ({
              id,
              mine: first,
              who,
              body,
              at,
            }))}
          />
        )}
      </PaneBody>
      <p className="shrink-0 border-t p-4 text-muted-foreground">
        {chat.b_kind === null && chat.b === site.owner
          ? "To answer, open this chat under Messages."
          : "You can read this chat, but not write in it. Opening it was recorded."}
      </p>
    </>
  );
}
