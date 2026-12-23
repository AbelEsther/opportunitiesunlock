import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Chats } from "@/components/account/Chats";
import { SelectField } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { Lines } from "@/components/site/Conversation";
import { readChat, useAllChats, type SeenChat } from "@/lib/account/chats";
import { wat } from "@/lib/live/time";
import { site } from "@/lib/site";

import { BoardState, Pill, plural } from "./board";
import { matches, SearchBox } from "./SearchBox";

/** Administrators write to anyone here. Any administrator can answer a chat with Opportunities Unlock. */
export function Inbox({ who }: { who: string }) {
  return (
    <section aria-labelledby="inbox">
      <h2 id="inbox" className="text-3xl font-bold">
        Messages
      </h2>
      <p className="mb-6 mt-2 max-w-2xl text-lg">
        Message a student, a mentor, someone in a school or organisation, or another administrator.
        Except to administrators, your messages come from “{site.owner}”, and every administrator
        can read and answer them.
      </p>
      <Chats who={who} side="admin" />
    </section>
  );
}

const kinds: Record<string, string> = { student: "student", mentor: "mentor", school: "admin" };

/** Every chat between two people. The words load only when one is opened, and that is recorded. */
export function Oversight() {
  const query = useAllChats();
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("");
  const all = query.data ?? [];
  const groups = [...new Set(all.map((chat) => chat.group))].sort();
  const shown = all.filter(
    (chat) =>
      (!group || chat.group === group) &&
      matches(search, [chat.a, chat.b, chat.group, `chat ${chat.number}`]),
  );
  return (
    <section aria-labelledby="chats">
      <h2 id="chats" className="text-3xl font-bold">
        Everyone’s chats
      </h2>
      <p className="mb-6 mt-2 max-w-2xl text-lg">
        Chats between students, mentors and the people who run a group. Read one only to keep
        someone safe: each time you open a chat, it is recorded.
      </p>
      {!query.data ? (
        <BoardState query={query} />
      ) : (
        <>
          <div className="grid max-w-3xl gap-5 sm:grid-cols-2">
            <SearchBox
              label="Search chats"
              placeholder="Name, number or group"
              value={search}
              onChange={setSearch}
            />
            <SelectField
              label="Group"
              value={group}
              onChange={(event) => setGroup(event.target.value)}
            >
              <option value="">All groups</option>
              {groups.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </SelectField>
          </div>
          {shown.length ? (
            <ul className="mt-6 max-w-3xl divide-y border-y">
              {shown.map((chat) => (
                <Seen key={chat.id} chat={chat} />
              ))}
            </ul>
          ) : (
            <p className="mt-6 text-lg">{all.length ? "Nothing matches." : "No chats yet."}</p>
          )}
        </>
      )}
    </section>
  );
}

function Seen({ chat }: { chat: SeenChat }) {
  const [open, setOpen] = useState(false);
  const query = useQuery({
    queryKey: ["admin", "chats", "read", chat.id],
    enabled: open,
    retry: false,
    queryFn: () => readChat(chat.id),
  });
  const kind = (value: string | null) => (value ? ` (${kinds[value] ?? value})` : "");
  return (
    <li className="grid gap-3 py-5">
      <p className="flex flex-wrap items-center gap-2 text-lg font-semibold">
        <span className="break-words">
          {chat.a}
          {kind(chat.a_kind)} and {chat.b}
          {kind(chat.b_kind)}
        </span>
        {chat.stopped ? <Pill>Stopped</Pill> : null}
      </p>
      <p className="text-muted-foreground">
        Chat {chat.number}, {chat.group}. {plural(chat.messages, "message")}, last{" "}
        {wat(chat.last_at)}
      </p>
      {open && query.data ? (
        <div className="max-h-[60dvh] overflow-y-auto rounded-2xl border p-4" tabIndex={0}>
          <Lines
            lines={query.data.map(({ id, body, at, who, first }) => ({
              id,
              mine: first,
              who,
              body,
              at,
            }))}
          />
        </div>
      ) : null}
      {open && query.isError ? <p>We could not open it. Close it and try again.</p> : null}
      <button
        type="button"
        aria-expanded={open}
        className={buttonClass("outline", "min-h-11 justify-self-start")}
        onClick={() => setOpen(!open)}
      >
        {open ? "Close this chat" : "Read this chat"}
        <span className="sr-only">
          {" "}
          between {chat.a} and {chat.b}
        </span>
      </button>
    </li>
  );
}
