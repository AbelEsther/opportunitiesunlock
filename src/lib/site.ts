const DATES_LABEL = "Key dates and course checker";

/**
 * Wording used in more than one place. Change a label here and it changes everywhere.
 */
export const site = {
  name: "UnlockJAMB",
  tagline: "Study smarter. Practise confidently.",
  /** Always shown under the name, so nobody takes this for an official JAMB website. */
  owner: "Opportunities Unlock",
  byline: "By Opportunities Unlock",
  /** Header and closing button. Change this if joining stops being free. */
  joinLabel: "Join",
  studentLabel: "Join as a student",
  mentorLabel: "Apply to be a mentor",
  loginLabel: "Log in",
  logoutLabel: "Log out",
  contactLabel: "Contact",
  accountLabel: "Account",
  settingsLabel: "Profile",
  dashboardLabel: "My dashboard",
  googleLabel: "Continue with Google",
  mockLabel: "Take a mock exam",
  /** Shown in the FAQs. */
  cost: "It is free for students. Schools pay to use it with their own students and teachers. Contact us for a price.",
  syllabusUrl: "https://ibass.jamb.gov.ng/e-syllabus",
  homeLabel: "Home",
  resourcesLabel: "Resources",
  schoolsLabel: "For schools",
  practiceLabel: "Practice",
  progressLabel: "My progress",
  gamesLabel: "Game room",
  liveQuizzesLabel: "Live quizzes",
  classesLabel: "Live classes",
  planLabel: "Study plan",
  /** What a mentor sees where a student has the study plan. */
  studentPlansLabel: "Students’ plans",
  tutorLabel: "AI study tutor",
  /** What staff see instead: how much students use it, never what they ask. */
  tutorUseLabel: "AI tutor use",
  installLabel: "Install the app",
  readinessLabel: "Take the readiness test",
  /** Shown on the Contact and Privacy pages. Leave empty until there is an address to publish. */
  /** The dates and the course checker share a page, so that there are fewer pages. */
  datesLabel: DATES_LABEL,
  /** Named at the foot of every page, as she asked. */
  /** The year the site was built, for the copyright line. */
  built: 2026,
  builder: { name: "Esther Abel", url: "https://www.linkedin.com/in/abelesther/" },
  contactEmail: "opportunitiesunlock@gmail.com",
  independence:
    "UnlockJAMB is run by Opportunities Unlock. We are independent and are not part of JAMB.",
} as const;

/** The pages under "Study plan" in the menus. */
export const planLinks = [
  { label: site.planLabel, to: "/study-plan" },
  { label: site.progressLabel, to: "/my-progress" },
  { label: site.gamesLabel, to: "/game-room" },
] as const;

/** The pages under "Practice" in the header menu. The footer has only Practice itself, as the owner asked. */
export const practiceLinks = [
  { label: "Practice by subject", to: "/practice" },
  { label: "Mock Exam", to: "/mock-exam" },
  { label: "Wounds to Wings", to: "/practice/wounds-to-wings" },
] as const;

/** The pages under "Resources" in the header menu. */
export const resourceLinks = [
  { label: DATES_LABEL, to: "/key-dates" },
  { label: "JAMB 2027 reading text", to: "/reading-text" },
  { label: "Exam-day guide", to: "/exam-day" },
  { label: "After JAMB", to: "/after-jamb" },
] as const;

/** Any of the lists that open from a menu button. */
export type MenuLinks = typeof practiceLinks | typeof planLinks | typeof resourceLinks;
