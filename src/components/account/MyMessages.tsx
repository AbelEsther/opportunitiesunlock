import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { Chat, chatItem, NewChat, type ChatSide } from "@/components/account/Chats";
import { matches } from "@/components/admin/SearchBox";
import { ContactForm } from "@/components/site/ContactForm";
import { Lines, ReplyForm } from "@/components/site/Conversation";
import {
  Mailbox,
  PaneBody,
  PaneHead,
  PlainHead,
  smallButton,
  useOpenMail,
  type MailItem,
} from "@/components/site/Mailbox";
import { Loading } from "@/components/study/StudyPage";
import { chatsKey, useChats } from "@/lib/account/chats";
import {
  messageKinds,
  messagesKey,
  openMessage,
  useMyMessages,
  type MyMessage,
} from "@/lib/account/messages";
import { isMissing } from "@/lib/live/api";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

const questionItem = (item: MyMessage): MailItem => {
  const last = item.replies.at(-1);
  return {
    id: item.id,
    name: site.owner,
    about: messageKinds[item.kind] ?? "Message",
    preview: last?.body ?? item.body,
    at: last?.at ?? item.created_at,
    unread: item.replies.filter(({ unread }) => unread).length,
    ...(item.replies.some(({ from_admin }) => from_admin)
      ? {}
      : { flag: { text: "Waiting", tone: "plain" as const } }),
  };
};

const views = { all: "All", chats: "Chats", questions: "Questions" };

/** Chats with people, and questions to the administrators, in one list. */
export function MyMessages({
  who,
  side,
  grouped = false,
}: {
  who: string;
  side: ChatSide;
  grouped?: boolean;
}) {
  const queries = useQueryClient();
  const chats = useChats(who);
  const questions = useMyMessages(who);
  const [open, setOpen] = useOpenMail();
  const [search, setSearch] = useState("");
  const [view, setView] = useState<keyof typeof views>("all");

  if (chats.isPending || questions.isPending) return <Loading />;
  const rows = chats.data ?? [];
  const asked = questions.data ?? [];
  const items = [
    ...(view === "questions" ? [] : rows.map(chatItem)),
    ...(view === "chats" ? [] : asked.map(questionItem)),
  ]
    .filter(({ name, about, preview }) => matches(search, [name, about, preview]))
    .sort((a, b) => b.at.localeCompare(a.at));
  const row = rows.find(({ id }) => id === open);
  const question = asked.find(({ id }) => id === open);
  const back = () => setOpen(null);
  const refresh = () => queries.invalidateQueries({ queryKey: messagesKey(who) });

  return (
    <section aria-labelledby="messages">
      <h2 id="messages" className="text-3xl font-bold">
        Messages
      </h2>
      <div className="mb-5 mt-2 max-w-3xl">
        {chats.data === null ? (
          <p>
            {side === "student"
              ? "You can message people once your account is approved and we have any consent you need. You can still ask us a question."
              : "Chats are not open for this account yet. You can still ask us a question."}
          </p>
        ) : (
          <p>Answers appear here. We do not send them by email.</p>
        )}
        {chats.isError || (questions.isError && !isMissing(questions.error)) ? (
          <p role="alert" className="mt-2 font-semibold">
            We could not load all of your messages. Check your connection.
          </p>
        ) : null}
      </div>
      <Mailbox
        label="Your messages"
        items={items}
        open={open}
        onOpen={setOpen}
        search={{ label: "Search messages", value: search, onChange: setSearch }}
        empty="No messages yet."
        actions={
          <>
            {chats.data ? (
              <button
                type="button"
                className={smallButton("cta", "flex-1 whitespace-nowrap")}
                onClick={() => setOpen("new")}
              >
                New message
              </button>
            ) : null}
            <button
              type="button"
              className={smallButton("outline", "flex-1 whitespace-nowrap")}
              onClick={() => setOpen("ask")}
            >
              Ask a question
            </button>
          </>
        }
        filters={
          chats.data ? (
            <div className="flex gap-1 rounded-full bg-tint p-1" role="group" aria-label="Show">
              {(Object.keys(views) as (keyof typeof views)[]).map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={view === name}
                  className={cn(
                    "min-h-9 flex-1 rounded-full px-2 text-[0.9375rem] font-semibold",
                    view === name ? "bg-foreground text-background" : "hover:bg-tint-strong",
                  )}
                  onClick={() => setView(name)}
                >
                  {views[name]}
                </button>
              ))}
            </div>
          ) : null
        }
      >
        {row ? (
          <Chat key={row.id} row={row} side={side} grouped={grouped} onBack={back} />
        ) : question ? (
          <Question key={question.id} who={who} item={question} all={asked} onBack={back} />
        ) : open === "new" && chats.data ? (
          <NewChat
            side={side}
            grouped={grouped}
            onBack={back}
            onSent={async (id) => {
              await queries.invalidateQueries({ queryKey: chatsKey });
              setOpen(id);
            }}
          />
        ) : open === "ask" ? (
          <>
            <PlainHead title="Ask a question or report a problem" onBack={back} />
            <div className="min-h-0 flex-1 overflow-y-auto p-4 @3xl:p-6">
              <ContactForm onSent={refresh} />
            </div>
          </>
        ) : null}
      </Mailbox>
    </section>
  );
}

function Question({
  who,
  item,
  all,
  onBack,
}: {
  who: string;
  item: MyMessage;
  all: MyMessage[];
  onBack: () => void;
}) {
  const queries = useQueryClient();
  const refresh = () => queries.invalidateQueries({ queryKey: messagesKey(who) });
  const unread = item.replies.some((reply) => reply.unread);
  const last = item.replies.at(-1)?.id ?? 0;

  useEffect(() => {
    if (!unread) return;
    // It is on the screen now, so its number goes. If this fails, it comes back next time.
    openMessage(item, all).then(
      () => queries.invalidateQueries({ queryKey: messagesKey(who) }),
      () => undefined,
    );
    // Only when there is something new in this one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unread, last]);

  return (
    <>
      <PaneHead name={site.owner} about={messageKinds[item.kind] ?? "Message"} onBack={onBack} />
      <PaneBody last={last}>
        <Lines
          lines={[
            { id: "first", mine: true, who: "You", body: item.body, at: item.created_at },
            ...item.replies.map(({ id, from_admin, body, at }) => ({
              id,
              mine: !from_admin,
              who: from_admin ? site.owner : "You",
              body,
              at,
            })),
          ]}
        />
        {item.linked ? (
          <p className="text-sm text-muted-foreground">
            This came from our contact page with your email address, without logging in. If you did
            not write it, tell us.
          </p>
        ) : null}
      </PaneBody>
      {item.replies.some(({ from_admin }) => from_admin) ? (
        <ReplyForm source={item.source} id={item.id} label="Write back" onSent={refresh} />
      ) : (
        <p className="shrink-0 border-t p-4 text-muted-foreground">
          Waiting for an answer. It will appear here.
        </p>
      )}
    </>
  );
}
