import { ENGLISH } from "@/lib/study/subjects";

import { courseEntries } from "./course-list";

/**
 * Entry requirements for one course at one university. They are in course-list.ts.
 *
 * Copy requirements only from the official JAMB brochure or the university's own website. A
 * mistake here can cost a student their admission, so an entry is hidden until approvedBy is set.
 */
export type CourseEntry = {
  course: string;
  university: string;
  /** Subjects everyone needs, besides Use of English. */
  required: string[];
  /** Any further subjects the student chooses, for example one of Mathematics or Physics. */
  choose: {
    count: number;
    from: string[];
    /** How the brochure describes them, when it gives a kind of subject and not a list. */
    words?: string;
    /** Subjects that may or may not count, because the brochure does not say. We never guess. */
    unsure?: string[];
    /** Only one of these can count. */
    onlyOne?: string[];
  } | null;
  oLevel: string;
  special: string | null;
  source: { name: string; url: string };
  /** The day the requirements were last checked, as yyyy-mm-dd. */
  checked: string;
  approvedBy: string | null;
};

export const approvedCourses = (entries: readonly CourseEntry[] = courseEntries) =>
  entries.filter((entry) => entry.approvedBy !== null);

export type CourseResult = {
  result: "Matches" | "Does not match" | "Check with the university";
  problems: string[];
  /** What the brochure leaves unclear about the student's subjects. */
  unclear: string | null;
  entry: CourseEntry | null;
};

/** Other names that students use. Never a city by itself: it could mean another university there. */
const otherNames: Record<string, string[]> = {
  "university of lagos": ["unilag", "university of lagos akoka"],
  "university of ibadan": ["ui", "uniibadan"],
  "university of nigeria nsukka": ["unn", "nsukka", "university of nigeria"],
  "obafemi awolowo university": ["oau", "ife", "obafemi awolowo university ile ife"],
  "university of benin": ["uniben"],
  "university of ilorin": ["unilorin"],
  "medicine and surgery": ["medicine", "mbbs", "mbbs medicine and surgery"],
  "nursing science": ["nursing", "nursing nursing science"],
  accounting: ["accountancy", "accountancy accounting", "accounts"],
  law: ["common law"],
};
const clean = (name: string) =>
  name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[.’']/g, "")
    .replace(/[^a-z]+/g, " ")
    .trim();
const same = (name: string, typed: string) => {
  const [real, given] = [clean(name), clean(typed)];
  return real === given || otherNames[real]?.includes(given) === true;
};
export const listed = (items: readonly string[], word = "or") =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} ${word} ${items.at(-1)}`;

export function checkCourse(
  course: string,
  university: string,
  subjects: readonly string[],
  entries: readonly CourseEntry[] = courseEntries,
): CourseResult {
  const entry =
    approvedCourses(entries).find(
      (item) => same(item.course, course) && same(item.university, university),
    ) ?? null;
  if (!entry) {
    return { result: "Check with the university", problems: [], unclear: null, entry };
  }
  const own = subjects.filter((name) => name !== ENGLISH);
  const problems = entry.required
    .filter((name) => !own.includes(name))
    .map((name) => `You need ${name}, but you have not chosen it.`);
  let unclear: string | null = null;
  if (entry.choose) {
    const { count, from, words, unsure = [], onlyOne = [] } = entry.choose;
    const others = own.filter((name) => !entry.required.includes(name));
    const limited = others.filter((name) => onlyOne.includes(name));
    const extra = others.filter((name) => from.includes(name));
    const have = extra.length - Math.max(0, limited.length - 1);
    const maybe = others.filter((name) => unsure.includes(name));
    if (have >= count) {
      // Enough subjects that certainly count.
    } else if (have + maybe.length >= count) {
      unclear = `The brochure asks for ${count} from ${words ?? listed(from)}. It does not say whether ${listed(maybe, "and")} ${maybe.length === 1 ? "counts" : "count"}, so ask the university before you register.`;
    } else if (limited.length > 1) {
      problems.push(`Only one of ${listed(onlyOne)} counts, and you have ${limited.length}.`);
    } else {
      problems.push(`You need ${count} from ${words ?? listed(from)}, but you have ${have}.`);
    }
  }
  return {
    result: problems.length ? "Does not match" : unclear ? "Check with the university" : "Matches",
    problems,
    unclear: problems.length ? null : unclear,
    entry,
  };
}
