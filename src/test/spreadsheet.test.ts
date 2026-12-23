import { describe, expect, it } from "vitest";

import { matchSubjects, readCsv, rowProblem, toMentors } from "@/lib/account/spreadsheet";

describe("Teacher lists", () => {
  it("read quoted cells, line breaks and semicolons", () => {
    expect(readCsv('Name,Subjects\r\n"Obi, Ada","Physics, ""Maths""\nBiology"')).toEqual([
      ["Name", "Subjects"],
      ["Obi, Ada", 'Physics, "Maths"\nBiology'],
    ]);
    expect(readCsv("Name;Email\nAda;a@b.co")[1]).toEqual(["Ada", "a@b.co"]);
  });

  it("know the short names of subjects", () => {
    expect(matchSubjects("English, maths and CRS; Physical and Health Education").found).toEqual([
      "Use of English",
      "Mathematics",
      "Christian Religious Studies",
      "Physical and Health Education",
    ]);
    expect(matchSubjects("Physics/Rocketry")).toEqual({
      found: ["Physics"],
      unknown: ["Rocketry"],
    });
  });

  it("find the columns in any order, below a title, with split names", () => {
    const [first, ...rest] = toMentors([
      ["Bright Future College staff"],
      [],
      ["Subjects taught", "Surname", "First name", "Email address"],
      ["Government", "Okoro", "Emeka", "Emeka@School.ng"],
      ["", "", "", ""],
      ["Biology", "Bello", "Tunde", "tunde@school.ng"],
    ]);
    expect(first).toMatchObject({
      row: 4,
      name: "Emeka Okoro",
      email: "emeka@school.ng",
      subjects: ["Government"],
    });
    expect(rest).toHaveLength(1);
  });

  it("explain what is wrong with a row", () => {
    const rows = toMentors([
      ["Full name", "Email", "Subjects"],
      ["Ada Obi", "ada@school.ng", "Physics"],
      ["Ada Two", "ADA@school.ng", "Physics"],
      ["No Email", "", "Physics"],
      ["No Subject", "x@school.ng", "Rocketry"],
    ]);
    expect(rows.map((row) => rowProblem(row, rows))).toEqual([
      null,
      "This email is on the list twice.",
      "The email is missing.",
      "We do not know this subject: Rocketry.",
    ]);
  });

  it("say so when there are no headings", () => {
    expect(() => toMentors([["Ada", "ada@school.ng"]])).toThrow("headings");
  });
});
