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

export const messagesKey = (who: string) => ["account", "my-messages", who];
export const useMyMessages = (who: string, enabled = true) =>
  useQuery({
    queryKey: messagesKey(who),
    enabled: enabled && who !== "",
    retry: false,
    refetchInterval: 60_000,
    queryFn: () => call<MyMessage[]>("my_messages"),
  });
export const unreadIn = (messages: MyMessage[] | undefined) =>
  messages?.reduce((sum, { replies }) => sum + replies.filter(({ unread }) => unread).length, 0) ??
  0;

export const markRead = () => call<null>("read_my_messages");
export const sendReply = (admin: boolean, p_source: MessageSource, p_id: string, body: string) =>
  call<null>(admin ? "admin_reply_case" : "reply_to_case", {
    p_source,
    p_id,
    p_body: body.trim(),
  });
