/**
 * Wording used in more than one place. Change a label here and it changes everywhere.
 */
export const site = {
  name: "Opportunities Unlock JAMB Mentorship",
  shortName: "Opportunities Unlock",
  /** Header and closing button. Change this if joining stops being free. */
  joinLabel: "Join free",
  studentLabel: "Join as a student",
  mentorLabel: "Apply to be a mentor",
  loginLabel: "Log in",
  mockLabel: "Take a mock exam",
  /** Shown in the FAQs. Replace this once the price is decided. */
  cost: "[TO CONFIRM]",
  syllabusUrl: "https://ibass.jamb.gov.ng/e-syllabus",
  homeLabel: "Home",
  resourcesLabel: "Resources",
  mentorsLabel: "For mentors",
  practiceLabel: "Practice",
  planLabel: "Study plan",
  tutorLabel: "Study Tutor",
  installLabel: "Install the app",
  readinessLabel: "Take the readiness test",
  /** Shown on the Contact and Privacy pages. Leave empty until there is an address to publish. */
  contactEmail: "opportunitiesunlock@gmail.com",
  independence: "We are independent and are not part of JAMB.",
} as const;

/** The pages under "Resources" in the header menu. */
export const resourceLinks = [
  { label: "Key dates", to: "/key-dates" },
  { label: "JAMB 2027 reading text", to: "/reading-text" },
  { label: "Course and subject checker", to: "/course-checker" },
  { label: "Exam-day guide", to: "/exam-day" },
  { label: "After JAMB", to: "/after-jamb" },
] as const;
