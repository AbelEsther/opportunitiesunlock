import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { buttonClass } from "@/components/site/buttons";
import { useSessionUser } from "@/lib/account/session";

import { StudentDetails } from "./StudentDetails";

const itemClass =
  "flex min-h-14 w-full flex-col justify-center rounded-xl border-2 border-input px-4 py-2 text-left hover:border-foreground hover:bg-secondary";

/**
 * For someone who has confirmed their email and not said the rest. Only students get the student form:
 * mentors, schools and organisations have forms of their own.
 */
export function FinishAccount({ chosen }: { chosen: readonly string[] }) {
  const meant = useSessionUser()?.joining;
  const [student, setStudent] = useState(meant === "student");
  if (student)
    return (
      <>
        <button
          type="button"
          className={buttonClass("outline", "mb-8")}
          onClick={() => setStudent(false)}
        >
          I am not a student
        </button>
        <StudentDetails chosen={chosen} />
      </>
    );
  return (
    <section aria-labelledby="joining" className="max-w-2xl">
      {meant === "mentor" || meant === "school" ? (
        <div className="mb-10 rounded-2xl bg-tint p-5 text-lg">
          <p>
            You are joining as{" "}
            {meant === "mentor" ? "a mentor" : "an admin of a school or organisation"}. There is one
            more form to fill in.
          </p>
          <Link
            to={meant === "mentor" ? "/become-a-mentor" : "/admin-registration"}
            className={buttonClass("cta", "mt-4")}
          >
            {meant === "mentor" ? "Go on with my application" : "Go on with my registration"}
          </Link>
        </div>
      ) : null}
      <h2 id="joining" className="text-2xl font-bold">
        {meant && meant !== "student" ? "Joining as something else?" : "What are you joining as?"}
      </h2>
      <ul className="mt-4 grid gap-3 text-lg">
        <li>
          <button type="button" className={itemClass} onClick={() => setStudent(true)}>
            <strong>Student</strong>I am preparing for JAMB.
          </button>
        </li>
        <li>
          <Link to="/become-a-mentor" className={itemClass}>
            <strong>Mentor or teacher</strong>I want to help students.
          </Link>
        </li>
        <li>
          <Link to="/admin-registration" className={itemClass}>
            <strong>Admin</strong>I run a school or organisation, and want to register it.
          </Link>
        </li>
      </ul>
    </section>
  );
}
