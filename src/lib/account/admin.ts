import { useQuery, useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

const PAGE = 1000;

/** The database sends at most 1,000 rows at a time, so this asks until there are no more. */
async function every<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: Error | null }>,
) {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE) return rows;
  }
}

export type AdminData = {
  students: (Tables<"students"> & { email: string; suspended: boolean })[];
  mentors: (Tables<"mentors"> & { email: string; suspended: boolean })[];
  guardians: Map<string, Tables<"student_guardians">>;
};

/** Everything here is protected by the database: anyone else gets only their own row. */
export function useAdminData(enabled: boolean) {
  return useQuery({
    queryKey: ["admin"],
    enabled,
    queryFn: async (): Promise<AdminData> => {
      const [students, mentors, profiles, guardians] = await Promise.all([
        every((a, b) =>
          supabase.from("students").select("*").order("created_at").order("user_id").range(a, b),
        ),
        every((a, b) =>
          supabase.from("mentors").select("*").order("created_at").order("user_id").range(a, b),
        ),
        every((a, b) => supabase.from("profiles").select("*").order("user_id").range(a, b)),
        every((a, b) =>
          supabase.from("student_guardians").select("*").order("student_id").range(a, b),
        ),
      ]);
      const people = new Map(profiles.map((row) => [row.user_id, row]));
      const extra = (id: string) => ({
        email: people.get(id)?.email ?? "",
        suspended: people.get(id)?.suspended ?? false,
      });
      return {
        students: students.map((row) => ({ ...row, ...extra(row.user_id) })),
        mentors: mentors.map((row) => ({ ...row, ...extra(row.user_id) })),
        guardians: new Map(guardians.map((row) => [row.student_id, row])),
      };
    },
  });
}

export function useRefreshAdmin() {
  const queries = useQueryClient();
  return () => queries.invalidateQueries({ queryKey: ["admin"] });
}

export type ImpactFilter = { from: string; to: string; subject: string };

/** Counts only. Nothing here can name or identify a person. */
export function countImpact({ students, mentors }: AdminData, filter: ImpactFilter) {
  const inRange = (date: string) =>
    (!filter.from || date.slice(0, 10) >= filter.from) &&
    (!filter.to || date.slice(0, 10) <= filter.to);
  const chosen = students.filter(
    (row) => inRange(row.created_at) && (!filter.subject || row.subjects.includes(filter.subject)),
  );
  const helpers = mentors.filter(
    (row) => inRange(row.created_at) && (!filter.subject || row.subjects.includes(filter.subject)),
  );
  return [
    ["Students registered", chosen.length],
    ["Students linked with a mentor", chosen.filter((row) => row.mentor_id).length],
    [
      "Students waiting for parental consent",
      chosen.filter((row) => row.consent_status === "pending").length,
    ],
    ["Mentor applications", helpers.length],
    [
      "Approved mentors",
      helpers.filter((row) => row.status === "approved" && !row.suspended).length,
    ],
  ] as const;
}

const cell = (value: string | number) => {
  // A leading =, +, - or @ would run as a formula in a spreadsheet.
  const text = String(value).replace(/^([=+\-@])/, "'$1");
  return `"${text.replaceAll('"', '""')}"`;
};
export const toCsv = (rows: readonly (readonly (string | number)[])[]) =>
  rows.map((row) => row.map(cell).join(",")).join("\r\n");
