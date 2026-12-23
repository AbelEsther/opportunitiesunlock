import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { call } from "@/lib/study/sync";

import { jambSubjects } from "./details";
import { isOther } from "./other-subject";

/** docs/database/mentor-applications.sql has the same limits. */
export const BIO_WORDS = { min: 20, max: 100 };
export const LONG_WORDS = 150;
export const APPROACH_WORDS = 50;
export const LONG_CHARACTERS = 4000;
export const MAX_HOURS = 40;
export const MAX_STUDENTS = 50;
/** Saved with each application. Change it whenever the rules on /mentor-code change. */
export const CODE_VERSION = "23 December 2026";

export const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;
export const times = [
  ["Morning", "Before 12 noon"],
  ["Afternoon", "12 noon to 5 pm"],
  ["Evening", "After 5 pm"],
] as const;
export const qualifications = [
  "Secondary school certificate",
  "Undergraduate, still studying",
  "NCE",
  "OND",
  "HND",
  "Bachelor’s degree",
  "Postgraduate diploma or certificate",
  "Master’s degree",
  "Doctorate",
  "Other",
] as const;

export const confirmations = [
  ["adult", "I am at least 18 years old."],
  ["accurate", "The information I provided is accurate."],
  ["conduct", "I agree to the mentor code of conduct and safeguarding guidelines."],
  ["payments", "I understand that mentors must not request payments from students."],
  [
    "review",
    "I understand that authorised admins may review platform conversations for safeguarding.",
  ],
  ["privacy", "I have read the privacy notice."],
] as const;

export const countWords = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

const short = (message: string) => z.string().trim().min(2, message).max(120, message);
const words = (label: string, min: number) =>
  z
    .string()
    .trim()
    .max(LONG_CHARACTERS, `Keep “${label}” under 4,000 characters.`)
    .refine((text) => countWords(text) >= min, {
      error: ({ input }) =>
        `Write at least ${min} words for “${label}”. You have ${countWords(String(input))}.`,
    });
const whole = (message: string, max: number) =>
  z.coerce.number(message).int(message).min(1, message).max(max, message);

export const applicationSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name.").max(100),
  country: short("Enter your country."),
  state: short("Enter your state or region."),
  time_zone: short("Choose your time zone."),
  photo: z.string().min(1, "Add your profile photo."),
  bio: z
    .string()
    .trim()
    .max(1000, "Keep your bio under 1,000 characters.")
    .refine((text) => countWords(text) >= BIO_WORDS.min && countWords(text) <= BIO_WORDS.max, {
      error: `Write your bio in ${BIO_WORDS.min} to ${BIO_WORDS.max} words.`,
    })
    .refine((text) => !/@|https?:|www\.|(\d[ \-()]*){9,}/i.test(text), {
      error: "Take your email, phone number and links out of your bio. Students will read it.",
    }),
  subjects: z
    // Anything but a JAMB subject has been checked by `readMentorSubjects`.
    .array(z.union([z.enum(["Use of English", ...jambSubjects]), z.string().refine(isOther)]))
    .min(1, "Choose between 1 and 10 subjects.")
    .max(10, "Choose between 1 and 10 subjects."),
  qualification: z.enum(qualifications, "Choose your highest qualification."),
  institution: short("Enter where you studied."),
  course: short("Enter the course you studied."),
  current_role: short("Enter your current role."),
  experience: words("Teaching or mentoring experience", LONG_WORDS),
  motivation: words("Why would you like to mentor an UnlockJAMB student?", LONG_WORDS),
  days: z.array(z.enum(days)).min(1, "Choose the days you are available."),
  times: z
    .array(z.enum(["Morning", "Afternoon", "Evening"]))
    .min(1, "Choose the times that suit you."),
  hours_per_week: whole(`Enter your hours per week, from 1 to ${MAX_HOURS}.`, MAX_HOURS),
  max_students: whole(
    `Enter how many students you can support, from 1 to ${MAX_STUDENTS}.`,
    MAX_STUDENTS,
  ),
  approach: words("How would you support a student…", APPROACH_WORDS),
  linkedin: z
    .string()
    .trim()
    .max(200)
    .refine(
      (text) => !text || /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/in\/[^\s<>"]+$/i.test(text),
      {
        error: "Copy your whole LinkedIn address. It starts with https://www.linkedin.com/in/",
      },
    ),
  cv: z.string(),
});
export type MentorAnswers = z.infer<typeof applicationSchema>;

export const sendApplication = (
  answers: MentorAnswers,
  confirmed: Record<string, boolean>,
): Promise<void> =>
  call("submit_mentor_application", { p: { ...answers, confirmed, code_version: CODE_VERSION } });

/** For administrators. Null for someone who applied before the longer form. */
export type FullApplication = Omit<
  MentorAnswers,
  | "full_name"
  | "bio"
  | "subjects"
  | "experience"
  | "motivation"
  | "current_role"
  | "cv"
  | "linkedin"
> & { current_role_text: string; linkedin: string | null; has_cv: boolean; confirmed_at: string };
export const useFullApplication = (id: string, enabled = true) =>
  useQuery({
    queryKey: ["admin", "mentor-application", id],
    enabled,
    retry: false,
    staleTime: 5 * 60_000,
    queryFn: () => call<FullApplication | null>("admin_mentor_application", { p_id: id }),
  });
export const readCv = (p_id: string) => call<string | null>("admin_mentor_cv", { p_id });

export type MentorCard = {
  id: string;
  name: string;
  subjects: string[];
  bio: string;
  photo: string;
};
/** The public side of mentors. Quietly empty until the database part is there. */
export const useMentorCards = (ids: string[]) =>
  useQuery({
    queryKey: ["account", "mentor-cards", ...ids],
    enabled: ids.length > 0,
    retry: false,
    staleTime: 5 * 60_000,
    queryFn: () => call<MentorCard[]>("mentor_cards", { p_ids: ids }),
  });
