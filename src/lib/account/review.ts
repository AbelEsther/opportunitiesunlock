/** What docs/database/review-sign-ups.sql adds. Not yet in the generated types. */
type Reviewed = {
  review_status?: "pending" | "approved" | "rejected";
  review_note?: string | null;
  reviewed_at?: string | null;
  rejected_at?: string | null;
};
export const reviewOf = (row: object) => row as Reviewed;

/** A student's place in the review. Everyone counts as approved until the database part is there. */
export const studentReview = (student: object) => reviewOf(student).review_status ?? "approved";
export const isApproved = (student: object) => studentReview(student) === "approved";
