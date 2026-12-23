import { useState } from "react";

import { Field, FormError } from "@/components/account/fields";
import { matches, SearchBox } from "@/components/admin/SearchBox";
import { DeleteAccount } from "@/components/admin/DeleteAccount";
import { buttonClass } from "@/components/site/buttons";
import { supabase } from "@/integrations/supabase/client";
import type { AdminData } from "@/lib/account/admin";

import { Confirm, useAction } from "./People";

const order = { pending: 0, active: 1, paused: 2 };
const label = { pending: "Waiting for you", active: "Active", paused: "Paused" };

/** Prices are agreed and paid outside the site. This only opens the account and sets its limits. */
export function Schools({ data }: { data: AdminData }) {
  const [search, setSearch] = useState("");
  const schools = data.schools
    .filter((row) =>
      matches(search, [row.name, row.town, row.state, row.contact_name, row.phone, row.email]),
    )
    .sort((a, b) => order[a.status] - order[b.status]);
  return (
    <section>
      <h2 className="text-3xl font-bold">Schools ({schools.length})</h2>
      <p className="mt-2 max-w-2xl text-lg">
        Contact a new school, agree a price, then switch it on with the number of students and
        teachers you agreed. The site does not take payments.
      </p>
      {data.schools.length ? (
        <div className="mt-6">
          <SearchBox
            label="Search schools"
            placeholder="School, town, state or contact"
            value={search}
            onChange={setSearch}
          />
        </div>
      ) : null}
      {schools.length ? (
        <ul className="mt-6 max-w-4xl divide-y border-y">
          {schools.map((school) => (
            <School
              key={`${school.id}-${school.status}`}
              school={school}
              students={data.students.filter(({ school_id }) => school_id === school.id).length}
              teachers={
                [...data.teachers.values()].filter(
                  ({ school_id, status }) => school_id === school.id && status !== "removed",
                ).length
              }
            />
          ))}
        </ul>
      ) : (
        <p className="mt-6 text-lg">
          {data.schools.length ? "No schools found." : "No school has asked for an account yet."}
        </p>
      )}
    </section>
  );
}

function School({
  school,
  students,
  teachers,
}: {
  school: AdminData["schools"][number];
  students: number;
  teachers: number;
}) {
  const { busy, error, run } = useAction();
  const [studentLimit, setStudentLimit] = useState(String(school.student_limit || ""));
  const [teacherLimit, setTeacherLimit] = useState(String(school.teacher_limit || ""));
  const ready = Number(studentLimit) > 0 && Number(teacherLimit) > 0;
  const save = (p_status: "active" | "paused") =>
    void run(() =>
      supabase.rpc("admin_set_school", {
        p_school_id: school.id,
        p_status,
        p_student_limit: Number(studentLimit),
        p_teacher_limit: Number(teacherLimit),
      }),
    );
  return (
    <li className="py-6">
      <p className="text-xl font-bold">
        {school.name}{" "}
        <span className="ml-1 inline-block rounded-full bg-secondary px-3 py-0.5 font-sans text-sm font-semibold tracking-normal">
          {label[school.status]}
        </span>
      </p>
      <p className="mt-1 break-words text-muted-foreground">
        {school.town}, {school.state}. {school.contact_name}, {school.contact_role},{" "}
        <a
          href={`tel:${school.phone.replace(/[^+\d]/g, "")}`}
          className="font-semibold text-primary underline underline-offset-4"
        >
          {school.phone}
        </a>
        , {school.email}.
      </p>
      <p className="mt-1">
        {students} students and {teachers} teachers have joined.
      </p>
      <div className="mt-4 grid max-w-md grid-cols-2 gap-4">
        <Field
          label="Students allowed"
          type="number"
          min={1}
          max={100000}
          value={studentLimit}
          onChange={(event) => setStudentLimit(event.target.value)}
        />
        <Field
          label="Teachers allowed"
          type="number"
          min={1}
          max={10000}
          value={teacherLimit}
          onChange={(event) => setTeacherLimit(event.target.value)}
        />
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        {school.status === "active" ? (
          <>
            <button
              type="button"
              className={buttonClass("cta", "min-h-11 disabled:opacity-60")}
              disabled={busy || !ready}
              onClick={() => save("active")}
            >
              Save limits
            </button>
            <Confirm
              label="Pause"
              title={`Pause ${school.name}?`}
              busy={busy}
              onConfirm={() => save("paused")}
            >
              The school and its teachers will not be able to see any students until you switch it
              on again.
            </Confirm>
          </>
        ) : (
          <Confirm
            quiet={false}
            label="Switch on"
            title={`Switch on ${school.name}?`}
            busy={busy || !ready}
            onConfirm={() => save("active")}
          >
            Do this once you have checked the school is real and agreed a price. It will get its
            codes for teachers and students.
          </Confirm>
        )}
        <DeleteAccount id={school.owner_id} name={school.name}>
          This removes the school’s account and codes. Its teachers can no longer see students. The
          teachers’ and students’ own accounts stay.
        </DeleteAccount>
      </div>
      {ready ? null : (
        <p className="mt-2 text-muted-foreground">Enter both limits before you switch it on.</p>
      )}
      <FormError>{error}</FormError>
    </li>
  );
}
