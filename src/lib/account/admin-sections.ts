export const adminSections = [
  "overview",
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
