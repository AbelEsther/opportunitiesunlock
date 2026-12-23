/** A subject that is not on the JAMB list is saved with this in front, so nobody takes it for one that is. */
const OTHER = "Other: ";
export const OTHER_LENGTH = 50;

export const isOther = (subject: string) => subject.startsWith(OTHER.trim());
export const makeOther = (text: string) => OTHER + text;
/** What the mentor typed, or undefined if they have not chosen Other. */
export const otherText = (subjects: readonly string[]) =>
  subjects.find(isOther)?.slice(OTHER.length);

/** Tidies the subjects, or says what is wrong. The database checks the same things. */
export function readMentorSubjects(
  chosen: readonly string[],
): { subjects: string[]; problem?: never } | { problem: string } {
  if (chosen.length === 0 || chosen.length > 10)
    return { problem: "Choose between 1 and 10 subjects." };
  const other = otherText(chosen)?.trim();
  if (other === undefined) return { subjects: [...chosen] };
  if (other.length < 2) return { problem: "Write the other subject you can help with." };
  if (/[@\d<>]/.test(other))
    return { problem: "Write only the name of the other subject, with no numbers or email." };
  return {
    subjects: [...chosen.filter((subject) => !isOther(subject)), makeOther(other)],
  };
}
