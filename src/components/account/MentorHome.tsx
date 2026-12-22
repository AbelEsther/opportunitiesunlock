import { useQuery } from "@tanstack/react-query";

import { Loading } from "@/components/study/StudyPage";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export function MentorHome({ mentor }: { mentor: Tables<"mentors"> }) {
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
  if (query.isError) return <p className="text-lg">We could not load your students. Try again.</p>;
  if (!query.data) return <Loading />;
  return (
    <section>
      <h2 className="text-2xl font-bold">Your students</h2>
      {query.data.length === 0 ? (
        <p className="mt-3 text-lg">You are approved. We will link you with a student soon.</p>
      ) : (
        <ul className="mt-4 max-w-3xl divide-y border-y">
          {query.data.map((student) => (
            <li key={student.user_id} className="py-4">
              <p className="font-display text-xl font-bold">{student.preferred_name}</p>
              <p className="text-muted-foreground">
                {student.subjects.join(", ")}. Exam year {student.exam_year}.
              </p>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 max-w-2xl text-muted-foreground">
        Weekly scores and messages are not connected yet. They will appear here when they are.
      </p>
    </section>
  );
}
