import { z } from "zod";
import { jambSubjects, states } from "./details";
import { PASSWORD_MAX } from "./password";
import { isOther } from "./other-subject";
const name = z.string().trim().min(2, "Enter your full name.").max(100);
const subject = z.enum(["Use of English", ...jambSubjects]);
export const credentialsSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(255),
  // `passwordProblem` in password.ts checks that it is strong and typed the same twice.
  password: z.string().min(1, "Choose a password.").max(PASSWORD_MAX),
});
export const studentSchema = z
  .object({
    p_full_name: name,
    p_preferred_name: z.string().trim().min(1, "Enter the name you like to be called.").max(50),
    p_state: z.enum(states, { error: "Choose your state." }),
    p_subjects: z
      .array(subject)
      .length(4)
      .refine(
        (s) => new Set(s).size === 4 && s.includes("Use of English"),
        "Choose three different subjects besides Use of English.",
      ),
    p_exam_year: z
      .number()
      .int()
      .refine(
        (y) => y >= new Date().getFullYear() && y <= new Date().getFullYear() + 6,
        "Choose your exam year.",
      ),
    p_is_adult: z.boolean(),
    p_guardian_name: z.string().trim().max(100).optional(),
    p_guardian_email: z.string().trim().max(255).optional(),
  })
  .superRefine((d, ctx) => {
    if (!d.p_is_adult) {
      if ((d.p_guardian_name?.length ?? 0) < 2)
        ctx.addIssue({
          code: "custom",
          message: "Enter your parent or guardian’s full name.",
          path: ["p_guardian_name"],
        });
      if (!z.email().safeParse(d.p_guardian_email).success)
        ctx.addIssue({
          code: "custom",
          message: "Enter a correct email for your parent or guardian.",
          path: ["p_guardian_email"],
        });
    }
  });
/** The database checks the same two limits in `apply_as_mentor`. */
export const MENTOR_WORDS = 150;
export const MENTOR_CHARACTERS = 4000;
export const countWords = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
const answer = (label: string) =>
  z
    .string()
    .trim()
    .max(MENTOR_CHARACTERS, `Keep “${label}” under 4,000 characters.`)
    .refine((text) => countWords(text) >= MENTOR_WORDS, {
      error: ({ input }) =>
        `Write at least ${MENTOR_WORDS} words for “${label}”. You have ${countWords(String(input))}.`,
    });
export const mentorSchema = z.object({
  p_full_name: name,
  p_subjects: z
    // Anything but a JAMB subject has been checked by `readMentorSubjects`.
    .array(z.union([subject, z.string().refine(isOther)]))
    .min(1)
    .max(10)
    .refine((s) => new Set(s).size === s.length, "Choose different subjects."),
  p_bio: answer("Introduce yourself"),
  p_experience: answer("Your experience"),
  p_motivation: answer("Why do you want to help?"),
});
export function canContactMentor(consent: string, suspended: boolean) {
  return consent !== "pending" && !suspended;
}
