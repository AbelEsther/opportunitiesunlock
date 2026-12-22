import { ENGLISH } from "@/lib/study/subjects";

/**
 * Entry requirements that someone has checked and approved.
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
  choose: { count: number; from: string[] } | null;
  oLevel: string;
  special: string | null;
  source: { name: string; url: string };
  /** The day the requirements were last checked, as yyyy-mm-dd. */
  checked: string;
  approvedBy: string | null;
};

export const courseEntries: readonly CourseEntry[] = [];

export const approvedCourses = (entries: readonly CourseEntry[] = courseEntries) =>
  entries.filter((entry) => entry.approvedBy !== null);

export type CourseResult = {
  result: "Matches" | "Does not match" | "Check with the university";
  problems: string[];
  entry: CourseEntry | null;
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const listed = (items: readonly string[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} or ${items.at(-1)}`;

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
  if (!entry) return { result: "Check with the university", problems: [], entry };
  const own = subjects.filter((name) => name !== ENGLISH);
  const problems = entry.required
    .filter((name) => !own.includes(name))
    .map((name) => `You need ${name}, but you have not chosen it.`);
  if (entry.choose) {
    const { count, from } = entry.choose;
    const extra = own.filter((name) => from.includes(name) && !entry.required.includes(name));
    if (extra.length < count) {
      problems.push(`You need ${count} from ${listed(from)}, but you have ${extra.length}.`);
    }
  }
  return { result: problems.length ? "Does not match" : "Matches", problems, entry };
}
