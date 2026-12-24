import { describe, expect, it } from "vitest";

import { readPerson, type Person } from "@/lib/account/person";

const full: Person = {
  age: "24",
  gender: "female",
  whatsapp: "0803 123-4567",
  socials: [{ site: "instagram", url: "instagram.com/ada" }],
};
const read = (change: Partial<Person> = {}, from = 18, whatsappOptional = false) =>
  readPerson({ ...full, ...change }, { from, whatsappOptional });

describe("what every registration form asks for", () => {
  it("tidies the number and the link", () => {
    expect(read().person).toEqual({
      age: 24,
      gender: "female",
      whatsapp: "08031234567",
      socials: [{ site: "instagram", url: "https://instagram.com/ada" }],
    });
  });
  it("keeps mentors and admins to 18 or over, and lets students be younger", () => {
    expect(read({ age: "17" }).problem).toMatch(/at least 18/);
    expect(read({ age: "17" }, 10).problem).toBeUndefined();
    for (const age of ["", "9", "101", "1e1", "17.5"])
      expect(read({ age }, 10).problem).toMatch(/age/);
  });
  it("needs a WhatsApp number, except from a student", () => {
    expect(read({ whatsapp: "" }).problem).toMatch(/WhatsApp/);
    expect(read({ whatsapp: "" }, 10, true).person).toMatchObject({ whatsapp: null });
    expect(read({ whatsapp: "123" }, 10, true).problem).toMatch(/WhatsApp/);
  });
  it("checks that each link belongs to the site they chose", () => {
    const one = (site: Person["socials"][number]["site"], url: string) =>
      read({ socials: [{ site, url }] }).problem;
    expect(one("linkedin", "https://www.linkedin.com/in/ada")).toBeUndefined();
    expect(one("twitter", "x.com/ada")).toBeUndefined();
    expect(one("facebook", "https://m.facebook.com/ada")).toBeUndefined();
    expect(one("facebook", "https://facebook.com.evil.com/ada")).toMatch(/Facebook/);
    expect(one("linkedin", "javascript:alert(1)")).toMatch(/LinkedIn/);
    expect(one("", "x.com/ada")).toMatch(/which social media/);
    expect(one("", "")).toBeUndefined();
  });
});
