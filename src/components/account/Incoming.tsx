import { Confirm } from "@/components/live/Confirm";
import { buttonClass } from "@/components/site/buttons";
import { links, useIncoming } from "@/lib/account/links";
import { useAccountAction } from "@/lib/account/school";

import { FormError } from "./fields";

/** Student requests and assignments waiting for this mentor or school. */
export function Incoming({ id, kind }: { id: string; kind: "mentor" | "school" }) {
  const query = useIncoming(id);
  const { busy, error, run } = useAccountAction();
  // A school’s admin can be a mentor too, and then gets both kinds.
  const asking =
    query.data?.filter(
      ({ for_mentor }) => (for_mentor ?? kind === "mentor") === (kind === "mentor"),
    ) ?? [];
  if (!asking.length) return <FormError>{error}</FormError>;
  return (
    <section aria-labelledby="asking" className="mb-10 rounded-2xl border-2 border-foreground p-5">
      <h2 id="asking" className="text-2xl font-bold">
        {kind === "mentor" ? "Students waiting for your decision" : "Students asking to join"} (
        {asking.length})
      </h2>
      <p className="mt-1 max-w-2xl">
        {kind === "mentor"
          ? "These students have asked for you or been assigned by an administrator. Accept only if you have time to help. They become your students only when you accept."
          : "Say yes only to students of your school. Each one uses a student place."}
      </p>
      <ul className="mt-4 divide-y border-y">
        {asking.map((student) => (
          <li
            key={student.id}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-4"
          >
            <span className="min-w-0 flex-1 basis-56 break-words">
              <strong className="block text-lg">{student.name}</strong>
              {student.subjects.join(", ")}. Exam year {student.exam_year}.
            </span>
            <span className="flex flex-wrap gap-3">
              <button
                type="button"
                className={buttonClass("cta", "min-h-11")}
                disabled={busy}
                onClick={() => void run(() => links.answer(student.id, true))}
              >
                Accept
                <span className="sr-only"> {student.name}</span>
              </button>
              <Confirm
                label={kind === "mentor" ? "Reject" : "Decline"}
                title={`${kind === "mentor" ? "Reject" : "Decline"} ${student.name}?`}
                text="We will tell them you could not accept. They can ask someone else."
                yes={kind === "mentor" ? "Reject" : "Decline"}
                onYes={() => void run(() => links.answer(student.id, false))}
              />
            </span>
          </li>
        ))}
      </ul>
      <FormError>{error}</FormError>
    </section>
  );
}
