import { useQuery } from "@tanstack/react-query";

import { call } from "@/lib/study/sync";

/** A game question that the Super Admin checks. From docs/database/question-checks.sql. */
export type PlayItem = {
  id: string;
  number: number;
  kind: "teaser" | "mistake";
  subject: string;
  topic: string;
  prompt: string;
  options: string[];
  /** The place of the right answer, or of the wrong line. */
  answer: number;
  why: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  updated_at: string;
  decided_at: string | null;
  decided_email: string | null;
  /** The last day a teaser was used. */
  last_day: string | null;
  today: boolean;
};
export const ITEMS = ["admin", "items"];
export const useItems = (enabled = true) =>
  useQuery({
    queryKey: ITEMS,
    enabled,
    retry: false,
    queryFn: () => call<PlayItem[]>("super_items"),
  });
