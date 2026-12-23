import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { Chats, type ChatSide } from "@/components/account/Chats";
import { ContactForm } from "@/components/site/ContactForm";
import { Lines, ReplyForm } from "@/components/site/Conversation";
import { Loading } from "@/components/study/StudyPage";
import {
  markRead,
  messageKinds,
  messagesKey,
  unreadIn,
  useMyMessages,
} from "@/lib/account/messages";
import { isMissing } from "@/lib/live/api";
import { site } from "@/lib/site";

/** Everything this person has sent to the administrators, with the answers. */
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
  const query = useMyMessages(who);
  const unread = unreadIn(query.data);
  const refresh = () => queries.invalidateQueries({ queryKey: messagesKey(who) });

  useEffect(() => {
    if (!unread) return;
    // They are on the screen now, so the number in the menu goes. If this fails, it stays.
    markRead().then(
      () => queries.invalidateQueries({ queryKey: messagesKey(who) }),
      () => undefined,
    );
  }, [unread, who, queries]);

  return (
    <div className="grid max-w-3xl gap-12">
      <section aria-labelledby="messages">
        <h2 id="messages" className="mb-6 text-3xl font-bold">
          Messages
        </h2>
        <Chats who={who} side={side} grouped={grouped} />
      </section>
      <section aria-labelledby="questions">
        <h2 id="questions" className="text-2xl font-bold">
          Questions and problems
        </h2>
        <p className="mt-2 text-lg">
          What you have sent {site.owner} from the contact form, and our answers. Look here for a
          reply: we do not send it by email.
        </p>
        {query.isPending ? (
          <Loading />
        ) : query.isError ? (
          <p className="mt-6 text-lg">
            {isMissing(query.error)
              ? "Your messages will appear here soon."
              : "We could not load your messages. Check your connection."}
          </p>
        ) : query.data.length ? (
          <ul className="mt-6 grid gap-6">
            {query.data.map((item) => (
              <li key={item.id} className="grid gap-4 rounded-2xl bg-tint p-5">
                <h3 className="text-xl font-bold">{messageKinds[item.kind] ?? "Message"}</h3>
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
                {item.replies.some(({ from_admin }) => from_admin) ? (
                  <ReplyForm
                    source={item.source}
                    id={item.id}
                    label="Write back"
                    onSent={refresh}
                  />
                ) : (
                  <p className="text-muted-foreground">Waiting for an answer.</p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 text-lg">You have not sent a message yet.</p>
        )}
      </section>
      <section aria-labelledby="new-message">
        <h2 id="new-message" className="mb-6 text-2xl font-bold">
          Ask a question or report a problem
        </h2>
        <div className="text-lg">
          <ContactForm onSent={refresh} />
        </div>
      </section>
    </div>
  );
}
