import { reviewOf, studentReview } from "@/lib/account/review";
import { site } from "@/lib/site";

/** Tells a student that their account is waiting, or was not approved, and what still works. */
export function ReviewNotice({ student }: { student: object }) {
  const status = studentReview(student);
  if (status === "approved") return null;
  const note = reviewOf(student).review_note;
  return (
    <div className="mb-8 max-w-3xl rounded-2xl border-2 border-foreground px-5 py-4 text-lg">
      <h2 className="text-xl font-bold">
        {status === "pending" ? "We are checking your account" : "Your account was not approved"}
      </h2>
      {note ? <p className="mt-2 whitespace-pre-line break-words">{note}</p> : null}
      <p className="mt-2">
        {status === "pending"
          ? "An administrator will check it, and the answer will appear here. "
          : ""}
        You can use practice and your study plan now, but not the {site.tutorLabel}, live classes,
        live quizzes, games with others, or a mentor or school.
      </p>
      {status === "rejected" ? (
        <p className="mt-2">
          If you think this is a mistake, email{" "}
          <a
            href={`mailto:${site.contactEmail}`}
            className="break-words font-semibold text-primary underline underline-offset-4"
          >
            {site.contactEmail}
          </a>
          .
        </p>
      ) : null}
    </div>
  );
}
