/** The rules for a new password, in the order the form shows them. Older passwords still work for logging in. */
const common = /password|passw0rd|qwerty|abc123|12345|unlockjamb|letmein|iloveyou/i;

const rules: { text: string; ok: (password: string, email: string) => boolean }[] = [
  { text: "At least 8 characters", ok: (password) => password.length >= 8 },
  { text: "A capital letter (A to Z)", ok: (password) => /[A-Z]/.test(password) },
  { text: "A small letter (a to z)", ok: (password) => /[a-z]/.test(password) },
  { text: "A number (0 to 9)", ok: (password) => /[0-9]/.test(password) },
  {
    text: "A symbol, such as ! ? @ # or *",
    ok: (password) => /[!-/:-@[-`{-~]/.test(password),
  },
  {
    text: "Hard to guess: not your email name, “password” or “12345”",
    ok: (password, email) => {
      const name = email.trim().split("@")[0]?.toLowerCase() ?? "";
      return (
        password !== "" &&
        !common.test(password) &&
        (name.length < 4 || !password.toLowerCase().includes(name))
      );
    },
  },
];

/** The longest password the login service can keep. */
export const PASSWORD_MAX = 72;

export const passwordRules = (password: string, email = "") =>
  rules.map(({ text, ok }) => ({ text, met: ok(password, email) }));

/** What is wrong with a new password, or undefined if nothing is. */
export function passwordProblem(password: string, again: string, email = "") {
  const missing = passwordRules(password, email).filter(({ met }) => !met);
  if (missing.length)
    return `Your password needs to be stronger. Still missing: ${missing
      .map(({ text }) => text.charAt(0).toLowerCase() + text.slice(1))
      .join("; ")}.`;
  if (password !== again) return "The two passwords are not the same. Type them again.";
  return undefined;
}
