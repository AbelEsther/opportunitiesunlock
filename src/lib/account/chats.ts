import { useQuery } from "@tanstack/react-query";

import { isMissing } from "@/lib/live/api";
import { call } from "@/lib/study/sync";

/** All in docs/database/groups-and-chats.sql. The database decides whose names each person may see. */
export type ChatRow = {
  id: string;
  /** With Opportunities Unlock, not with one person. */
  team: boolean;
  name: string;
  kind: "student" | "mentor" | "school" | "admin" | "team" | null;
  /** For administrators: the group the person belongs to. */
  group: string | null;
  last_at: string;
  last: string | null;
  unread: number;
  stopped: "me" | "them" | null;
  can_send: boolean;
};
export type ChatLine = { id: number; body: string; at: string; mine: boolean; by: string | null };
export type ContactKind = "admin" | "mentor" | "student";

export const chatsKey = ["account", "chats"];
/** Null means chats are not switched on, or this person cannot use them yet. */
export const useChats = (who: string, enabled = true) =>
  useQuery({
    queryKey: [...chatsKey, who],
    enabled: enabled && who !== "",
    retry: false,
    refetchInterval: 30_000,
    queryFn: async (): Promise<ChatRow[] | null> => {
      try {
        return await call<ChatRow[]>("chat_list");
      } catch (error) {
        if (isMissing(error) || /CHATS_NOT_OPEN|NOT_ALLOWED/.test((error as Error).message))
          return null;
        throw error;
      }
    },
  });
export const unreadChats = (rows: ChatRow[] | null | undefined) =>
  rows?.reduce((sum, { unread }) => sum + unread, 0) ?? 0;

export const useChat = (id: string) =>
  useQuery({
    queryKey: [...chatsKey, "open", id],
    retry: 1,
    refetchInterval: 10_000,
    queryFn: () => call<ChatLine[]>("chat_open", { p_chat: id }),
  });

export const useContacts = (kind: ContactKind | "", group: string | null) =>
  useQuery({
    queryKey: [...chatsKey, "contacts", kind, group],
    enabled: kind !== "",
    queryFn: () =>
      call<{ id: string; name: string }[]>("chat_contacts", { p_kind: kind, p_group: group }),
  });
export const useGroups = (enabled: boolean) =>
  useQuery({
    queryKey: [...chatsKey, "groups"],
    enabled,
    queryFn: () => call<{ id: string; name: string }[]>("chat_groups"),
  });

/** Writes in a chat, or to a person, or to Opportunities Unlock when both are null. Returns the chat. */
export const sendChat = (p_chat: string | null, p_to: string | null, body: string) =>
  call<string>("chat_send", { p_chat, p_to, p_body: body.trim() });
export const stopChat = (p_chat: string, p_stop: boolean) =>
  call<null>("chat_stop", { p_chat, p_stop });
export const reportChat = (p_chat: string, p_text: string) =>
  call<null>("chat_report", { p_chat, p_text });

export type SeenChat = {
  id: string;
  number: number;
  a: string;
  b: string;
  a_kind: string | null;
  b_kind: string | null;
  group: string;
  last_at: string;
  messages: number;
  stopped: boolean;
};
/** `team` sees every group. `school` sees only its own (docs/database/school-chats.sql). */
export type Overseer = "team" | "school";
export const useAllChats = (by: Overseer) =>
  useQuery({
    queryKey: ["admin", "chats", by],
    retry: false,
    refetchInterval: 60_000,
    queryFn: () => call<SeenChat[]>(by === "team" ? "admin_chats" : "school_chats"),
  });
export const readChat = (by: Overseer, p_chat: string) =>
  call<{ id: number; body: string; at: string; who: string; first: boolean }[]>(
    by === "team" ? "admin_read_chat" : "school_read_chat",
    { p_chat },
  );
