/** Subjects candidates can take in JAMB UTME besides Use of English. */
export const jambSubjects = [
  "Agricultural Science",
  "Arabic",
  "Biology",
  "Chemistry",
  "Christian Religious Studies",
  "Commerce",
  "Computer Studies",
  "Economics",
  "Fine Arts",
  "French",
  "Geography",
  "Government",
  "Hausa",
  "History",
  "Home Economics",
  "Igbo",
  "Islamic Studies",
  "Literature in English",
  "Mathematics",
  "Music",
  "Physical and Health Education",
  "Physics",
  "Principles of Accounts",
  "Yoruba",
] as const;

export const states = [
  "Abia",
  "Adamawa",
  "Akwa Ibom",
  "Anambra",
  "Bauchi",
  "Bayelsa",
  "Benue",
  "Borno",
  "Cross River",
  "Delta",
  "Ebonyi",
  "Edo",
  "Ekiti",
  "Enugu",
  "Federal Capital Territory",
  "Gombe",
  "Imo",
  "Jigawa",
  "Kaduna",
  "Kano",
  "Katsina",
  "Kebbi",
  "Kogi",
  "Kwara",
  "Lagos",
  "Nasarawa",
  "Niger",
  "Ogun",
  "Ondo",
  "Osun",
  "Oyo",
  "Plateau",
  "Rivers",
  "Sokoto",
  "Taraba",
  "Yobe",
  "Zamfara",
  "Outside Nigeria",
] as const;

const messages: [RegExp, string][] = [
  [
    /invalid login credentials/i,
    "That email and password do not match. Try again, or reset your password.",
  ],
  [/email not confirmed/i, "Confirm your email first. Open the link we sent you, then log in."],
  [
    /already registered|already exists/i,
    "There is already an account with this email. Log in instead.",
  ],
  [
    /password.*(weak|short|characters|pwned|leaked)|weak_password/i,
    "Choose a stronger password. Use at least 8 characters, and avoid common ones.",
  ],
  [/different from the old/i, "Choose a password you have not used here before."],
  [/rate limit|too many|security purposes/i, "Too many tries. Wait a few minutes, then try again."],
  [/fetch|network|timeout/i, "We could not connect. Check your internet and try again."],
  [/INVALID_FULL_NAME/, "Enter your full name."],
  [/INVALID_PREFERRED_NAME/, "Enter the name you like to be called."],
  [/INVALID_STATE/, "Choose your state."],
  [/INVALID_SUBJECTS/, "Choose three different subjects besides Use of English."],
  [/INVALID_EXAM_YEAR/, "Choose your exam year."],
  [/INVALID_GUARDIAN_NAME/, "Enter your parent or guardian's full name."],
  [/INVALID_GUARDIAN_EMAIL/, "Enter a correct email address for your parent or guardian."],
  [
    /GUARDIAN_EMAIL_SAME_AS_STUDENT/,
    "Your parent or guardian's email must be different from yours.",
  ],
  [/ACCOUNT_EXISTS/, "Your details are already saved. Refresh the page to see them."],
  [/NOT_SIGNED_IN|jwt|session/i, "You have been logged out. Log in again."],
];

/** Turns a message from the login service or database into one a student can act on. */
export function friendly(error: { message: string }) {
  return (
    messages.find(([pattern]) => pattern.test(error.message))?.[1] ??
    "Something went wrong on our side. Try again in a moment."
  );
}
