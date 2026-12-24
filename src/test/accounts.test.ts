import { applicationSchema } from "@/lib/account/mentor-application";
import { passwordProblem } from "@/lib/account/password";
import { readMentorSubjects } from "@/lib/account/other-subject";
import { describe, expect, it } from "vitest";
import { kinds, mainKind, wrongKind } from "@/lib/account/kind";
import { canContactMentor, credentialsSchema, studentSchema } from "@/lib/account/validation";
const student = {
  p_full_name: "Test Student",
  p_preferred_name: "Test",
  p_state: "Lagos",
  p_subjects: ["Use of English", "Mathematics", "Physics", "Chemistry"],
  p_exam_year: new Date().getFullYear() + 1,
  p_is_adult: true,
};
describe("student account rules", () => {
  it("accepts an over-18 student without guardian details", () => {
    expect(studentSchema.safeParse(student).success).toBe(true);
  });
  it("requires guardian details for an under-18 student", () => {
    expect(studentSchema.safeParse({ ...student, p_is_adult: false }).success).toBe(false);
    expect(
      studentSchema.safeParse({
        ...student,
        p_is_adult: false,
        p_guardian_name: "Test Guardian",
        p_guardian_email: "guardian@example.test",
      }).success,
    ).toBe(true);
  });
  it("requires four different subjects including Use of English", () => {
    expect(
      studentSchema.safeParse({
        ...student,
        p_subjects: ["Biology", "Mathematics", "Physics", "Chemistry"],
      }).success,
    ).toBe(false);
    expect(
      studentSchema.safeParse({
        ...student,
        p_subjects: ["Use of English", "Physics", "Physics", "Chemistry"],
      }).success,
    ).toBe(false);
  });
  it("does not accept invented subjects", () => {
    expect(
      studentSchema.safeParse({
        ...student,
        p_subjects: ["Use of English", "Physics", "Made up", "Chemistry"],
      }).success,
    ).toBe(false);
  });
  it("blocks mentor contact while consent is pending", () => {
    expect(canContactMentor("pending", false)).toBe(false);
    expect(canContactMentor("received", false)).toBe(true);
    expect(canContactMentor("not_required", false)).toBe(true);
  });
  it("blocks mentor contact for suspended accounts", () => {
    expect(canContactMentor("received", true)).toBe(false);
  });
});
describe("mentor applications", () => {
  const words = (count: number) => "word ".repeat(count);
  const mentor = {
    full_name: "Test Mentor",
    country: "Nigeria",
    state: "Rivers",
    time_zone: "Africa/Lagos",
    photo: "data:image/jpeg;base64,/9j/AAAA",
    bio: words(30),
    subjects: ["Physics", "Other: Further Mathematics"],
    qualification: "HND",
    institution: "A polytechnic",
    course: "Physics",
    current_role: "Teacher",
    experience: words(150),
    motivation: words(150),
    days: ["Monday"],
    times: ["Evening"],
    hours_per_week: "3",
    max_students: "5",
    approach: words(50),
    linkedin: "",
    cv: "",
  };
  const problem = (change: object) =>
    applicationSchema.safeParse({ ...mentor, ...change }).error?.issues[0]?.message;
  it("accepts a full application, with or without a LinkedIn address", () => {
    expect(problem({})).toBeUndefined();
    expect(problem({ linkedin: "https://www.linkedin.com/in/test-mentor" })).toBeUndefined();
    expect(problem({ linkedin: "https://example.com/in/test" })).toMatch(/LinkedIn/);
  });
  it("keeps the bio short, and free of contact details", () => {
    expect(problem({ bio: words(19) })).toMatch(/20 to 100/);
    expect(problem({ bio: words(101) })).toMatch(/20 to 100/);
    expect(problem({ bio: `${words(30)} from 2015 - 2019` })).toBeUndefined();
    for (const contact of ["0803 123 4567", "me@example.com", "www.example.com"])
      expect(problem({ bio: words(30) + contact })).toMatch(/Take your email/);
  });
  it("accepts 50 words of teaching or mentoring experience, but not 49", () => {
    expect(problem({ experience: words(50) })).toBeUndefined();
    expect(problem({ experience: words(49) })).toContain("You have 49.");
  });
  it("accepts 50 words of motivation, but not 49", () => {
    expect(problem({ motivation: words(50) })).toBeUndefined();
    expect(problem({ motivation: words(49) })).toContain("You have 49.");
  });
  it("needs the longer answers, availability and photo", () => {
    expect(problem({ approach: words(49) })).toContain("You have 49.");
    expect(problem({ days: [] })).toMatch(/days/);
    expect(problem({ hours_per_week: "" })).toMatch(/hours/);
    expect(problem({ max_students: "51" })).toMatch(/students/);
    expect(problem({ photo: "" })).toMatch(/photo/);
  });
});
describe("a mentor's other subject", () => {
  it("is kept beside the JAMB subjects, and tidied", () => {
    expect(readMentorSubjects(["Physics", "Other:  Further Mathematics "])).toEqual({
      subjects: ["Physics", "Other: Further Mathematics"],
    });
  });
  it("needs a name, and cannot hold a phone number or an email", () => {
    for (const text of ["", " ", "a", "call 0803", "me@example.com"])
      expect(readMentorSubjects([`Other: ${text}`]).problem).toBeDefined();
    expect(readMentorSubjects([]).problem).toBeDefined();
  });
});
describe("credentials", () => {
  it("requires an email", () => {
    const password = "Mango-tree7";
    expect(credentialsSchema.safeParse({ email: "test@example.test", password }).success).toBe(
      true,
    );
    expect(credentialsSchema.safeParse({ email: "bad", password }).success).toBe(false);
  });
  it("takes only a strong password, typed the same twice", () => {
    const check = (password: string, again = password) =>
      passwordProblem(password, again, "chidi@example.com");
    expect(check("Mango-tree7")).toBeUndefined();
    for (const weak of [
      "",
      "Ab1!",
      "mango-tree7",
      "MANGO-TREE7",
      "Mango-tree",
      "Mangotree7",
      "Password1!",
      "Chidi-2027",
    ])
      expect(check(weak)).toMatch(/stronger/);
    expect(check("Mango-tree7", "Mango-tree8")).toMatch(/not the same/);
  });
});
describe("one email, one type of account", () => {
  it("lets each type log in only as itself", () => {
    for (const wanted of kinds) {
      for (const actual of kinds) {
        const problem = wrongKind(wanted, actual);
        // Schools and administrators share the Admin log in.
        if (wanted === actual || (wanted === "school" && actual === "admin"))
          expect(problem).toBeNull();
        else expect(problem).toContain("cannot log in as");
      }
    }
  });
  it("lets a new account start as anything except an administrator", () => {
    expect(kinds.filter((kind) => wrongKind(kind, null) === null)).toEqual([
      "student",
      "mentor",
      "school",
    ]);
  });
  it("treats an old account with two roles as an administrator only", () => {
    expect(mainKind(["student", "admin"])).toBe("admin");
    expect(mainKind([])).toBeNull();
  });
});
