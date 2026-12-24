/** Parts of the student and mentor dashboards that open from the side menu. */
export const dashboardSections = [
  "overview",
  "mentor",
  "students",
  "plans",
  "tutor",
  "ask",
  "schedule",
  "quiz",
  "game",
  "school",
  "teachers",
  "members",
  "class",
  "reports",
  "details",
  "profile",
  "messages",
  "chats",
  "requests",
  "activity",
] as const;
export type DashboardSection = (typeof dashboardSections)[number];

/** One page for a school or organisation, with these as its tabs. The first three are as administrators have them. */
export const teachingParts = [
  { section: "schedule", label: "Schedule a class" },
  { section: "quiz", label: "Create a live quiz" },
  { section: "reports", label: "Class and quiz reports" },
  { section: "class", label: "Ask us for a class" },
] as const;
