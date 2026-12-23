import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { canContactMentor } from "@/lib/account/validation";
import { isApproved } from "@/lib/account/review";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

import { useMentorCards } from "@/lib/account/mentor-application";
import { MentorCardView } from "./MentorCardView";
import { FindMentor } from "./FindPeople";

export function MentorStatus({ student }: { student: Tables<"students"> }) {
  const query = useQuery({
    queryKey: ["account", "my-mentor", student.user_id],
    enabled: canContactMentor(student.consent_status, false) && student.mentor_id !== null,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_my_mentor");
      if (error) throw error;
      return data;
    },
  });
  const cards = useMentorCards(query.data?.[0] && student.mentor_id ? [student.mentor_id] : []);
  return (
    <section className="mb-8 rounded-2xl bg-tint p-5">
      <h2 className="text-xl font-bold">Your mentor</h2>
      <p className="mt-2">
        {!isApproved(student)
          ? "You can have a mentor once an administrator has approved your account."
          : student.consent_status === "pending"
            ? "Mentor contact is locked until an admin records your parent or guardian’s consent."
            : query.isError
              ? "We could not load your mentor. Try again later."
              : query.data?.[0]
                ? `${query.data[0].full_name} is your mentor.`
                : student.mentor_id && query.isPending
                  ? "Loading your mentor…"
                  : "You have no mentor yet. Ask for one below, or an admin will link you with an approved mentor."}
      </p>
      {query.data?.[0] ? (
        <div className="mt-4">
          <MentorCardView
            name={query.data[0].full_name}
            subjects={query.data[0].subjects}
            card={cards.data?.[0]}
          />
        </div>
      ) : null}
      {isApproved(student) &&
      student.consent_status !== "pending" &&
      (student.mentor_id === null || query.data?.length === 0) ? (
        <FindMentor id={student.user_id} schoolId={student.school_id} />
      ) : (
        <p className="mt-2">
          <Link
            to="/dashboard"
            search={{ section: "messages" }}
            className="font-semibold text-primary underline underline-offset-4"
          >
            Open Messages
          </Link>
        </p>
      )}
    </section>
  );
}
