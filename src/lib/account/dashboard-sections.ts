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
  "details",
  "profile",
  "messages",
  "chats",
  "requests",
  "activity",
] as const;
export type DashboardSection = (typeof dashboardSections)[number];
