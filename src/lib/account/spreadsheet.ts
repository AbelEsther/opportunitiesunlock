import { jambSubjects } from "./details";

/** The message is written for the person who chose the file. */
export class SheetProblem extends Error {}

export const SHEET_TYPES = ".xlsx,.csv";
const MOST_ROWS = 500;

const parse = (xml: string) => new DOMParser().parseFromString(xml, "application/xml");
const tags = (node: Document | Element, name: string) => [...node.getElementsByTagName(name)];

/** "C7" is column 2, counting from 0. */
const columnOf = (cell: string) =>
  [...cell.replace(/\d/g, "")].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1;

/** Reads the first sheet of an Excel file. Dates and formulas are not needed here. */
async function readExcel(data: Uint8Array) {
  const { unzipSync, strFromU8 } = await import("fflate");
  let total = 0;
  const files = unzipSync(data, {
    filter: ({ name, originalSize }) => {
      if (
        !/^xl\/(workbook|sharedStrings|worksheets\/[^/]+|_rels\/workbook)\.xml(\.rels)?$/.test(name)
      )
        return false;
      total += originalSize;
      if (total > 30_000_000) throw new SheetProblem("This file is too big to open.");
      return true;
    },
  });
  const xml = (name: string) => {
    const file = files[name];
    return file ? parse(strFromU8(file)) : null;
  };
  const book = xml("xl/workbook.xml");
  const id = book && tags(book, "sheet")[0]?.getAttribute("r:id");
  const links = xml("xl/_rels/workbook.xml.rels");
  const target = links
    ? tags(links, "Relationship")
        .find((link) => link.getAttribute("Id") === id)
        ?.getAttribute("Target")
    : null;
  const sheet = target ? xml(target.startsWith("/") ? target.slice(1) : `xl/${target}`) : null;
  if (!sheet) throw new SheetProblem("We could not find a sheet in this file.");
  const text = (node: Element) =>
    tags(node, "t")
      // Notes on how a word is pronounced are not part of the text.
      .filter((part) => part.parentElement?.tagName !== "rPh")
      .map((part) => part.textContent)
      .join("");
  const strings = xml("xl/sharedStrings.xml");
  const shared = strings ? tags(strings, "si").map(text) : [];
  return tags(sheet, "row").map((row) => {
    const cells: string[] = [];
    tags(row, "c").forEach((cell, index) => {
      const place = cell.getAttribute("r");
      const value = tags(cell, "v")[0]?.textContent ?? "";
      const type = cell.getAttribute("t");
      cells[place ? columnOf(place) : index] =
        type === "s" ? (shared[Number(value)] ?? "") : type === "inlineStr" ? text(cell) : value;
    });
    return Array.from(cells, (cell) => (cell ?? "").trim());
  });
}

export function readCsv(text: string) {
  const first = text.split("\n", 1)[0] ?? "";
  const comma = first.split(";").length > first.split(",").length ? ";" : ",";
  const rows: string[][] = [[]];
  let cell = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  for (let i = 0; i < source.length; i += 1) {
    const letter = source[i]!;
    if (quoted) {
      if (letter !== '"') cell += letter;
      else if (source[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else quoted = false;
    } else if (letter === '"' && !cell.trim()) {
      quoted = true;
      cell = "";
    } else if (letter === comma || letter === "\n") {
      rows.at(-1)!.push(cell.trim());
      cell = "";
      if (letter === "\n") rows.push([]);
    } else cell += letter;
  }
  rows.at(-1)!.push(cell.trim());
  return rows;
}

const subjects = ["Use of English", ...jambSubjects] as const;
const plain = (text: string) => text.toLowerCase().replace(/[^a-z]/g, "");
const others: Record<string, (typeof subjects)[number]> = {
  english: "Use of English",
  englishlanguage: "Use of English",
  maths: "Mathematics",
  math: "Mathematics",
  crs: "Christian Religious Studies",
  crk: "Christian Religious Studies",
  irs: "Islamic Studies",
  irk: "Islamic Studies",
  literature: "Literature in English",
  literatureinenglish: "Literature in English",
  accounts: "Principles of Accounts",
  accounting: "Principles of Accounts",
  financialaccounting: "Principles of Accounts",
  agric: "Agricultural Science",
  agriculture: "Agricultural Science",
  computer: "Computer Studies",
  computerscience: "Computer Studies",
  ict: "Computer Studies",
  art: "Fine Arts",
  fineart: "Fine Arts",
  phe: "Physical and Health Education",
};

export function matchSubjects(text: string) {
  const found: string[] = [];
  const unknown: string[] = [];
  // "Use of English and Maths" has two subjects, but "Physical and Health Education" is one.
  const whole = text.replace(/physical\s*(and|&)\s*health\s*education/gi, "PHE");
  for (const part of whole.split(/[,;/\n&+]|\band\b/i).map((name) => name.trim())) {
    if (!part) continue;
    const name = plain(part);
    const match = subjects.find((subject) => plain(subject) === name) ?? others[name];
    if (!match) unknown.push(part);
    else if (!found.includes(match)) found.push(match);
  }
  return { found, unknown };
}

export type MentorRow = {
  /** As numbered in the spreadsheet. */
  row: number;
  name: string;
  email: string;
  subjects: string[];
  unknown: string[];
  bio: string;
  experience: string;
  motivation: string;
};

const headings = {
  first: /^first ?name/i,
  last: /^(last|sur|family) ?name/i,
  name: /name|^teacher|^mentor/i,
  email: /e-?mail/i,
  subjects: /subject/i,
  bio: /introduc|^about|^bio/i,
  experience: /experience/i,
  motivation: /^why|reason|motivation/i,
};

/** Finds the columns by their headings, in any order. */
export function toMentors(rows: readonly string[][]): MentorRow[] {
  const at = rows
    .slice(0, 15)
    .findIndex(
      (row) =>
        row.some((cell) => cell.length < 60 && headings.name.test(cell)) &&
        row.some(
          (cell) => cell.length < 60 && (headings.email.test(cell) || headings.subjects.test(cell)),
        ),
    );
  const top = rows[at];
  if (!top) {
    throw new SheetProblem(
      "We could not find the headings. The first row needs Full name, Email and Subjects. Try our template.",
    );
  }
  const column = (key: keyof typeof headings) => top.findIndex((cell) => headings[key].test(cell));
  const place = {
    first: column("first"),
    last: column("last"),
    email: column("email"),
    subjects: column("subjects"),
    bio: column("bio"),
    experience: column("experience"),
    motivation: column("motivation"),
    name: top.findIndex(
      (cell) =>
        headings.name.test(cell) && !headings.email.test(cell) && !headings.subjects.test(cell),
    ),
  };
  const found = rows.flatMap((row, index) => {
    if (index <= at || !row.some(Boolean)) return [];
    const get = (key: keyof typeof place) => row[place[key]] ?? "";
    const { found: known, unknown } = matchSubjects(get("subjects"));
    const name =
      place.first >= 0 && place.last >= 0 ? `${get("first")} ${get("last")}` : get("name");
    return [
      {
        row: index + 1,
        name: name.replace(/\s+/g, " ").trim(),
        email: get("email")
          .replace(/^mailto:/i, "")
          .toLowerCase(),
        subjects: known,
        unknown,
        bio: get("bio"),
        experience: get("experience"),
        motivation: get("motivation"),
      },
    ];
  });
  if (!found.length) throw new SheetProblem("There are no names under the headings.");
  if (found.length > MOST_ROWS) {
    throw new SheetProblem(`Upload up to ${MOST_ROWS} people at a time.`);
  }
  return found;
}

/** Reads the file in the browser. The file itself is never sent anywhere. */
export async function readMentors(file: File) {
  if (file.size > 5 * 1024 * 1024) throw new SheetProblem("This file is bigger than 5 MB.");
  const kind = /\.(xlsx|csv)$/i.exec(file.name)?.[1]?.toLowerCase();
  if (!kind) {
    throw new SheetProblem(
      "Choose an Excel file that ends in .xlsx, or a .csv file. For an older .xls file, open it in Excel and save it as .xlsx.",
    );
  }
  try {
    return toMentors(
      kind === "csv"
        ? readCsv(await file.text())
        : await readExcel(new Uint8Array(await file.arrayBuffer())),
    );
  } catch (error) {
    if (error instanceof SheetProblem) throw error;
    throw new SheetProblem("We could not open this file. It may be damaged or locked.");
  }
}

/** Why a teacher on the list cannot be added yet, or null. */
export function rowProblem(row: MentorRow, all: readonly MentorRow[]) {
  if (row.name.length < 2 || row.name.length > 100) return "The name is missing.";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(row.email) || row.email.length > 255)
    return row.email ? "The email is not right." : "The email is missing.";
  if (all.some((other) => other.email === row.email && other.row < row.row))
    return "This email is on the list twice.";
  if (row.unknown.length) return `We do not know this subject: ${row.unknown.join(", ")}.`;
  if (row.subjects.length === 0) return "The subjects are missing.";
  if (row.subjects.length > 10) return "Give up to 10 subjects.";
  return null;
}
