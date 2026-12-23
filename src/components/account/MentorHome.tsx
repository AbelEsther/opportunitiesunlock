import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { supabase } from "@/integrations/supabase/client";
import { useLive } from "@/lib/live/api";
import { useMySchool } from "@/lib/account/school";
import type { MenteeProgress } from "@/lib/live/types";
import { percent } from "@/lib/study/session";
import type { Tables } from "@/integrations/supabase/types";

export function MentorHome({ mentor }: { mentor: Tables<"mentors"> }) {
  const query = useMySchool(mentor.user_id);
  if (query.isPending) return <Loading />;
  const school = query.data;
  if (school?.teacher_status) {
    const text =
      mentor.status === "declined" || school.teacher_status === "removed"
        ? `You are no longer a teacher for ${school.name} here. Ask the school if you think this is a mistake.`
        : school.school_status !== "active"
          ? `${school.name}’s account is paused, so you cannot see your students right now.`
          : school.teacher_status === "pending"
            ? `${school.name} has not approved you yet. Ask them to log in and approve you. You cannot see any students until then.`
            : null;
    if (text) return <p className="max-w-2xl text-lg">{text}</p>;
    return (
      <>
        <p className="mb-6 text-lg font-semibold">You are a teacher at {school.name}.</p>
        <Students id={mentor.user_id} />
      </>
    );
  }
  if (mentor.status === "pending") {
    return (
      <div className="max-w-2xl text-lg">
        <h2 className="text-2xl font-bold">We are reviewing your application</h2>
        <p className="mt-3">
          Thank you for offering to help. An administrator will read it, and the result will appear
          on this page. You cannot see any students until then.
        </p>
      </div>
    );
  }
  if (mentor.status === "declined") {
    return (
      <div className="max-w-2xl text-lg">
        <h2 className="text-2xl font-bold">We cannot accept your application this time</h2>
        {mentor.review_note ? <p className="mt-3">{mentor.review_note}</p> : null}
        <p className="mt-3">Thank you for taking the time to apply.</p>
      </div>
    );
  }
  return <Students id={mentor.user_id} />;
}

function Students({ id }: { id: string }) {
  const query = useQuery({
    queryKey: ["account", "mentor-students", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select("user_id, preferred_name, subjects, exam_year")
        .eq("mentor_id", id)
        .order("preferred_name");
      if (error) throw error;
      return data;
    },
  });
  // Missing until the live quizzes and classes are switched on, so no error is shown for it.
  const live = useLive<MenteeProgress[]>("mentee_progress", {}, { who: id });
  if (query.isError) return <p className="text-lg">We could not load your students. Try again.</p>;
  if (!query.data) return <Loading />;
  return (
    <section>
      <div className="mb-10 flex flex-wrap gap-3">
        <Link to="/live-classes/host" className={buttonClass("cta")}>
          Schedule a class
        </Link>
        <Link to="/live-quizzes/host" className={buttonClass("cta")}>
          Create a live quiz
        </Link>
        <Link to="/live-classes" className={buttonClass("outline")}>
          Your classes
        </Link>
        <Link to="/live-quizzes" className={buttonClass("outline")}>
          Your quizzes
        </Link>
      </div>
      <h2 className="text-2xl font-bold">Your students</h2>
      {query.data.length === 0 ? (
        <p className="mt-3 text-lg">
          You are approved. You will see your students here once they are linked with you.
        </p>
      ) : (
        <ul className="mt-4 max-w-3xl divide-y border-y">
          {query.data.map((student) => (
            <li key={student.user_id} className="py-4">
              <p className="font-display text-xl font-bold">{student.preferred_name}</p>
              <p className="text-muted-foreground">
                {student.subjects.join(", ")}. Exam year {student.exam_year}.
              </p>
              <Live row={live.data?.find(({ id }) => id === student.user_id)} />
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 max-w-2xl text-muted-foreground">
        Scores from a student’s own practice and end-of-week quizzes, and messages, are not
        connected yet. They will appear here when they are.
      </p>
    </section>
  );
}

/** Real activity only: nothing shows until the student has been invited to something. */
function Live({ row }: { row: MenteeProgress | undefined }) {
  if (!row || row.classes.total + row.quizzes.length === 0) return null;
  const missed = row.classes.total - row.classes.attended;
  return (
    <div className="mt-2">
      {row.classes.total ? (
        <p>
          Live classes: attended {row.classes.attended}, missed {missed}.
        </p>
      ) : null}
      {row.quizzes.slice(0, 3).map((quiz) => (
        <p key={quiz.title + quiz.closed} className="break-words">
          {quiz.title}:{" "}
          <strong>
            {quiz.right === null
              ? "quiz not completed"
              : `${percent(quiz.right, quiz.of)}% (${quiz.right} of ${quiz.of})`}
          </strong>
        </p>
      ))}
    </div>
  );
}
