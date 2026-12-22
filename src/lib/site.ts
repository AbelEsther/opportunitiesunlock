/**
 * Wording used in more than one place. Change a label here and it changes everywhere.
 */
export const site = {
  name: "Opportunities Unlock JAMB Mentorship",
  shortName: "Opportunities Unlock",
  /** Header and closing button. Change this if joining stops being free. */
  joinLabel: "Join free",
  studentLabel: "Join as a student",
  mentorLabel: "Become a mentor",
  loginLabel: "Log in",
  syllabusUrl: "https://ibass.jamb.gov.ng/e-syllabus",
  practiceLabel: "Practice",
  planLabel: "Study plan",
  tutorLabel: "Study Tutor",
  installLabel: "Install the app",
  readinessLabel: "Take the readiness test",
  /** Shown on the Contact and Privacy pages. Leave empty until there is an address to publish. */
  contactEmail: "",
  independence: "We are independent and not affiliated with JAMB.",
} as const;

export const navLinks = [
  { label: "How it works", hash: "how-it-works" },
  { label: "Features", hash: "features" },
  { label: "For mentors", hash: "for-mentors" },
  { label: "FAQs", hash: "faqs" },
] as const;
