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
  joinLabel: "Join free",
  studentLabel: "Join as a student",
  mentorLabel: "Apply to be a mentor",
  loginLabel: "Log in",
  logoutLabel: "Log out",
  accountLabel: "Account",
  settingsLabel: "Settings",
  dashboardLabel: "My dashboard",
  googleLabel: "Continue with Google",
  mockLabel: "Take a mock exam",
  schoolLabel: "Set up a school account",
  /** Shown in the FAQs. */
  cost: "It is free for students. Schools pay to use it with their own students and teachers. Contact us for a price.",
  syllabusUrl: "https://ibass.jamb.gov.ng/e-syllabus",
  homeLabel: "Home",
  resourcesLabel: "Resources",
  mentorsLabel: "For mentors",
  schoolsLabel: "For schools",
  practiceLabel: "Practice",
  quizzesLabel: "Quizzes",
  liveQuizzesLabel: "Live quizzes",
  classesLabel: "Live classes",
  planLabel: "Study plan",
  tutorLabel: "Study Tutor",
  installLabel: "Install the app",
  readinessLabel: "Take the readiness test",
  /** Shown on the Contact and Privacy pages. Leave empty until there is an address to publish. */
  contactEmail: "opportunitiesunlock@gmail.com",
  independence:
    "UnlockJAMB is run by Opportunities Unlock. We are independent and are not part of JAMB.",
} as const;

/** The pages under "Study plan" in the menus. */
export const planLinks = [
  { label: site.planLabel, to: "/study-plan" },
  { label: site.quizzesLabel, to: "/quizzes" },
] as const;

/** The pages under "Live classes" in the menus. Both need an account. */
export const classLinks = [
  { label: site.classesLabel, to: "/live-classes" },
  { label: site.liveQuizzesLabel, to: "/live-quizzes" },
] as const;

/** The pages under "Resources" in the header menu. */
export const resourceLinks = [
  { label: "Key dates", to: "/key-dates" },
  { label: "JAMB 2027 reading text", to: "/reading-text" },
  { label: "Course and subject checker", to: "/course-checker" },
  { label: "Exam-day guide", to: "/exam-day" },
  { label: "After JAMB", to: "/after-jamb" },
] as const;

/** Any of the lists that open from a menu button. */
export type MenuLinks = typeof planLinks | typeof classLinks | typeof resourceLinks;
