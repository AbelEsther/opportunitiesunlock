import { useQuery } from "@tanstack/react-query";

import { call } from "@/lib/study/sync";

import type { Account } from "./use-account";

export type MessageSource = "message" | "report";
/** From docs/database/message-replies.sql. */
export type MyMessage = {
  source: MessageSource;
  id: string;
  kind: string;
  body: string;
  created_at: string;
  /** Sent from the contact page without logging in. From docs/database/link-messages.sql. */
  linked?: boolean;
  replies: { id: number; from_admin: boolean; body: string; at: string; unread: boolean }[];
};

export const messageKinds: Record<string, string> = {
  concern_about_person: "Concern about a person",
  wrong_question: "Wrong question",
  technical_problem: "Technical problem",
  something_else: "Question",
  concern: "Concern",
  question: "Question reported as wrong",
};
export const REPLY_LENGTH = 2000;

/** People with a dashboard are answered there. Everyone else is answered by email. */
export const isMember = (account: Account) =>
  (account.status === "student" || account.status === "mentor" || account.status === "school") &&
  !account.suspended &&
  !account.admin;

/** Answers opened on this device. The database marks all of them as read at once, so we wait for the last one. */
const SEEN = "unlockjamb:answers-read";
const seen = new Set<number>();
/** Kept on the device too, or a page that is loaded again would show them as new. */
function loadSeen() {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(SEEN) ?? "[]");
    if (Array.isArray(saved)) for (const id of saved) if (typeof id === "number") seen.add(id);
  } catch {
    // They show as new again, which does no harm.
  }
}
function saveSeen() {
  try {
    window.localStorage.setItem(SEEN, JSON.stringify([...seen].slice(-300)));
  } catch {
    // The same.
  }
}
export const messagesKey = (who: string) => ["account", "my-messages", who];
export const useMyMessages = (who: string, enabled = true) =>
  useQuery({
    queryKey: messagesKey(who),
    enabled: enabled && who !== "",
    retry: false,
    refetchInterval: 60_000,
    queryFn: async () => {
      loadSeen();
      return (await call<MyMessage[]>("my_messages")).map((item) => ({
        ...item,
        replies: item.replies.map((reply) => ({
          ...reply,
          unread: reply.unread && !seen.has(reply.id),
        })),
      }));
    },
  });
export const unreadIn = (messages: MyMessage[] | undefined) =>
  messages?.reduce((sum, { replies }) => sum + replies.filter(({ unread }) => unread).length, 0) ??
  0;

/** Opening one question reads its answers. */
export async function openMessage(item: MyMessage, all: MyMessage[]) {
  for (const { id } of item.replies) seen.add(id);
  saveSeen();
  if (all.some(({ replies }) => replies.some(({ id, unread }) => unread && !seen.has(id)))) return;
  await call<null>("read_my_messages");
}
export const sendReply = (admin: boolean, p_source: MessageSource, p_id: string, body: string) =>
  call<null>(admin ? "admin_reply_case" : "reply_to_case", {
    p_source,
    p_id,
    p_body: body.trim(),
  });
