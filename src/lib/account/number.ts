/**
 * A student's or mentor's number, such as 001, from docs/database/member-numbers.sql.
 * Undefined until that is applied, and for a mentor who is not approved yet.
 */
export function numberOf(person: object) {
  const value = (person as { member_number?: number | null }).member_number;
  return typeof value === "number" ? showNumber(value) : undefined;
}

export const showNumber = (value: number) => String(value).padStart(3, "0");
