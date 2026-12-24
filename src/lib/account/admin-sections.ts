export const adminSections = [
  "overview",
  "schedule",
  "quiz",
  "game",
  "applications",
  "requests",
  "consent",
  "students",
  "mentors",
  "schools",
  "tutor",
  "messages",
  "reports",
  "impact",
  "inbox",
  "chats",
  "players",
  "questions",
  "team",
  "activity",
  "view",
  "support",
  "workload",
  "followups",
  "downloads",
  "partner",
] as const;
export type AdminSection = (typeof adminSections)[number];
export type PeopleSection = Extract<AdminSection, "overview" | "consent" | "students" | "mentors">;

/** Which messages to show. */
export const caseTabs = ["new", "in_progress", "resolved", "all"] as const;
export type CaseTab = (typeof caseTabs)[number];
/** The parts of "Schedule a class" and of "Class and quiz reports". The first one is shown when none is named. */
export const classTabs = ["form", "requested", "classes"] as const;
export type ClassTab = (typeof classTabs)[number];
export const finishedTabs = ["quizzes", "classes"] as const;
export type FinishedTab = (typeof finishedTabs)[number];

export const signUpTabs = ["pending", "approved", "rejected", "all"] as const;
export type SignUpTab = (typeof signUpTabs)[number];
export const signUpKinds = ["student", "mentor", "school"] as const;
export type SignUpKind = (typeof signUpKinds)[number];

export const itemTabs = ["pending", "approved", "rejected", "all"] as const;
export type ItemTab = (typeof itemTabs)[number];
export const logTabs = ["log", "requests"] as const;
export type LogTab = (typeof logTabs)[number];

const tabsOf: Partial<Record<AdminSection, readonly string[]>> = {
  applications: signUpTabs,
  messages: caseTabs,
  schedule: classTabs,
  reports: finishedTabs,
  activity: logTabs,
  questions: itemTabs,
};
/** The part asked for, if this section has it. */
export const tabIn = (section: AdminSection | undefined, show: unknown) =>
  section && tabsOf[section]?.find((name) => name === show);

export type AdminSearch = {
  section?: AdminSection;
  show?: string;
  open?: string;
  kind?: SignUpKind;
};
