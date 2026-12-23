import { describe, expect, it } from "vitest";
import { canContactMentor, credentialsSchema, mentorSchema, studentSchema } from "@/lib/account/validation";
const student = { p_full_name: "Test Student", p_preferred_name: "Test", p_state: "Lagos", p_subjects: ["Use of English", "Mathematics", "Physics", "Chemistry"], p_exam_year: new Date().getFullYear() + 1, p_is_adult: true };
describe("student account rules", () => {
 it("accepts an over-18 student without guardian details", () => { expect(studentSchema.safeParse(student).success).toBe(true); });
 it("requires guardian details for an under-18 student", () => { expect(studentSchema.safeParse({ ...student, p_is_adult: false }).success).toBe(false); expect(studentSchema.safeParse({ ...student, p_is_adult: false, p_guardian_name: "Test Guardian", p_guardian_email: "guardian@example.test" }).success).toBe(true); });
 it("requires four different subjects including Use of English", () => { expect(studentSchema.safeParse({ ...student, p_subjects: ["Biology", "Mathematics", "Physics", "Chemistry"] }).success).toBe(false); expect(studentSchema.safeParse({ ...student, p_subjects: ["Use of English", "Physics", "Physics", "Chemistry"] }).success).toBe(false); });
 it("does not accept invented subjects", () => { expect(studentSchema.safeParse({ ...student, p_subjects: ["Use of English", "Physics", "Made up", "Chemistry"] }).success).toBe(false); });
 it("blocks mentor contact while consent is pending", () => { expect(canContactMentor("pending", false)).toBe(false); expect(canContactMentor("received", false)).toBe(true); expect(canContactMentor("not_required", false)).toBe(true); });
 it("blocks mentor contact for suspended accounts", () => { expect(canContactMentor("received", true)).toBe(false); });
});
describe("mentor applications", () => {
 const mentor = { p_full_name: "Test Mentor", p_subjects: ["Physics"], p_bio: "I teach Physics and enjoy helping students.", p_experience: "I have taught secondary school Physics for several years.", p_motivation: "I want to help students understand difficult topics." };
 it("accepts an application with experience and motivation", () => { expect(mentorSchema.safeParse(mentor).success).toBe(true); });
 it("requires subjects and meaningful experience", () => { expect(mentorSchema.safeParse({ ...mentor, p_subjects: [] }).success).toBe(false); expect(mentorSchema.safeParse({ ...mentor, p_experience: "" }).success).toBe(false); });
});
describe("credentials", () => { it("requires email and at least eight password characters", () => { expect(credentialsSchema.safeParse({ email: "test@example.test", password: "a-long-password" }).success).toBe(true); expect(credentialsSchema.safeParse({ email: "bad", password: "short" }).success).toBe(false); }); });
