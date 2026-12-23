import { useState, type FormEvent } from "react";

import { Confirm } from "@/components/live/Confirm";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { isApproved } from "@/lib/account/review";
import { useAccountAction, useMySchool } from "@/lib/account/school";

import { site } from "@/lib/site";

import { Field, FormError } from "./fields";
import { FindSchool } from "./FindPeople";

/** A student joins their school with a code, or leaves it. */
export function StudentSchool({ student }: { student: Tables<"students"> }) {
  const query = useMySchool(student.user_id);
  const { busy, error, run } = useAccountAction();
  const [code, setCode] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(() => supabase.rpc("join_school_as_student", { p_code: code }));
  };
  if (query.isPending) return <Loading />;
  if (query.isError)
    return <p className="text-lg">We could not load your school. Check your connection.</p>;
  return (
    <section className="mb-8 rounded-2xl bg-tint p-5">
      <h2 className="text-xl font-bold">Your school or organisation</h2>
      {query.data ? (
        <>
          <p className="mb-4 mt-2">
            You are linked with {query.data.name}. It can see your name, subjects, exam year and
            teacher.
          </p>
          <Confirm
            label="Leave this school"
            title={`Leave ${query.data.name}?`}
            text="Your school will no longer see you, and you will lose any teacher from the school. Your account stays open."
            yes="Leave the school"
            onYes={() => void run(() => supabase.rpc("leave_school"))}
          />
        </>
      ) : !isApproved(student) ? (
        <p className="mt-2">
          You can join your school once an administrator has approved your account.
        </p>
      ) : (
        <>
          <p className="mb-6 mt-2 max-w-2xl">
            Join your school or organisation if it uses {site.name}. It will see your name,
            subjects, exam year and teacher, and you can message its teachers and students. If it
            does not, you can skip this.
          </p>
          <FindSchool id={student.user_id} />
          <h3 className="mt-8 text-lg font-bold">Have a student code?</h3>
          <p className="mt-1">It links you straight away.</p>
          <form className="mt-3 grid max-w-sm gap-4" onSubmit={submit}>
            <Field
              label="Student code"
              required
              maxLength={30}
              autoComplete="off"
              autoCapitalize="characters"
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
            <button
              type="submit"
              disabled={busy}
              className={buttonClass("outline", "justify-self-start bg-background")}
            >
              Join my school
            </button>
          </form>
        </>
      )}
      <FormError>{error}</FormError>
    </section>
  );
}
