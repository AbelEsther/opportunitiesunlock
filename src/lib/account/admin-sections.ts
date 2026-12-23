export const adminSections = [
  "overview",
  "schedule",
  "quiz",
  "study-tutor",
  "applications",
  "consent",
  "students",
  "mentors",
  "schools",
  "tutor",
  "messages",
  "reports",
  "impact",
] as const;
export type AdminSection = (typeof adminSections)[number];
export type PeopleSection = Extract<
  AdminSection,
  "overview" | "applications" | "consent" | "students" | "mentors"
>;

/** Which messages or reports to show. */
export const caseTabs = ["new", "in_progress", "resolved", "all"] as const;
export type CaseTab = (typeof caseTabs)[number];
export type AdminSearch = { section?: AdminSection; show?: CaseTab };
