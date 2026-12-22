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
  practiceLabel: "Practice",
  planLabel: "Study plan",
  tutorLabel: "Study Tutor",
  installLabel: "Install the app",
  readinessLabel: "Take the readiness test",
  /** Shown on the Contact and Privacy pages. Leave empty until there is an address to publish. */
  contactEmail: "opportunitiesunlock@gmail.com",
  independence: "We are independent and are not part of JAMB.",
} as const;

export const navLinks = [
  { label: "How it works", hash: "how-it-works" },
  { label: "Features", hash: "features" },
  { label: "For mentors", hash: "for-mentors" },
  { label: "FAQs", hash: "faqs" },
] as const;
