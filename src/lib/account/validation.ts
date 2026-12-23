import { z } from "zod";
import { jambSubjects, states } from "./details";
const name = z.string().trim().min(2, "Enter your full name.").max(100);
const subject = z.enum(["Use of English", ...jambSubjects]);
export const credentialsSchema = z.object({ email: z.string().trim().email("Enter a valid email address.").max(255), password: z.string().min(8, "Use at least 8 characters for your password.").max(128) });
export const studentSchema = z.object({
  p_full_name: name,
  p_preferred_name: z.string().trim().min(1, "Enter the name you like to be called.").max(50),
  p_state: z.enum(states, { error: "Choose your state." }),
  p_subjects: z.array(subject).length(4).refine(s => new Set(s).size === 4 && s.includes("Use of English"), "Choose three different subjects besides Use of English."),
  p_exam_year: z.number().int().refine(y => y >= new Date().getFullYear() && y <= new Date().getFullYear() + 6, "Choose your exam year."),
  p_is_adult: z.boolean(),
  p_guardian_name: z.string().trim().max(100).optional(),
  p_guardian_email: z.string().trim().max(255).optional(),
}).superRefine((d, ctx) => {
  if (!d.p_is_adult) {
    if ((d.p_guardian_name?.length ?? 0) < 2) ctx.addIssue({ code: "custom", message: "Enter your parent or guardian’s full name.", path: ["p_guardian_name"] });
    if (!z.email().safeParse(d.p_guardian_email).success) ctx.addIssue({ code: "custom", message: "Enter a correct email for your parent or guardian.", path: ["p_guardian_email"] });
  }
});
export const mentorSchema = z.object({
  p_full_name: name,
  p_subjects: z.array(subject).min(1).max(10).refine(s => new Set(s).size === s.length, "Choose different subjects."),
  p_bio: z.string().trim().min(20, "Write an introduction of at least 20 characters.").max(600),
  p_experience: z.string().trim().min(20, "Tell us about your experience in at least 20 characters.").max(1500),
  p_motivation: z.string().trim().min(20, "Tell us why you want to help in at least 20 characters.").max(1500),
});
export function canContactMentor(consent: string, suspended: boolean) { return consent !== "pending" && !suspended; }
