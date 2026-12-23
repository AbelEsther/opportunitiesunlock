import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { countImpact, toCsv, type AdminData } from "@/lib/account/admin";

const student = (created_at: string, subjects: string[], mentor_id: string | null = null) =>
  ({
    full_name: "Secret Name",
    email: "secret@example.com",
    created_at,
    subjects,
    mentor_id,
    consent_status: "pending",
  }) as unknown as AdminData["students"][number];

const data: AdminData = {
  students: [
    student("2026-12-01T23:30:00Z", ["Physics"], "m"),
    student("2026-12-10T08:00:00Z", ["Commerce"]),
  ],
  mentors: [],
  guardians: new Map(),
  schools: [],
  teachers: new Map(),
};

describe("impact report", () => {
  it("filters by date and subject, including the first and last day", () => {
    const count = (filter: Partial<Parameters<typeof countImpact>[1]>) =>
      countImpact(data, { from: "", to: "", subject: "", ...filter })[0][1];
    expect(count({})).toBe(2);
    expect(count({ from: "2026-12-10", to: "2026-12-10" })).toBe(1);
    expect(count({ subject: "Physics" })).toBe(1);
    expect(count({ subject: "Biology" })).toBe(0);
  });

  it("never exports a name or email, and makes formulas safe", () => {
    const csv = toCsv(countImpact(data, { from: "", to: "", subject: "" }));
    expect(csv).not.toMatch(/secret/i);
    expect(toCsv([["=1+1", 'a "b"']])).toBe(`"'=1+1","a ""b"""`);
  });
});
