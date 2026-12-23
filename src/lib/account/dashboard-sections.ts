/** Parts of the student and mentor dashboards that open from the side menu. */
export const dashboardSections = [
  "overview",
  "mentor",
  "students",
  "schedule",
  "quiz",
  "school",
  "details",
] as const;
export type DashboardSection = (typeof dashboardSections)[number];
