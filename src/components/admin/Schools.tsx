import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { Field, FormError } from "@/components/account/fields";
import { matches, SearchBox } from "@/components/admin/SearchBox";
import { DeleteAccount } from "@/components/admin/DeleteAccount";
import { Tick } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { supabase } from "@/integrations/supabase/client";
import type { AdminData } from "@/lib/account/admin";
import { groupWord, schoolChecks, schoolExtra, type SchoolCheck } from "@/lib/account/school";
import { reviewOf } from "@/lib/account/review";
import { rejectSchool, signUps } from "@/lib/account/sign-ups";
import { wat } from "@/lib/live/time";

import { Confirm, useAction } from "./People";

const order = { pending: 0, active: 1, paused: 2 };
const label = { pending: "Waiting for you", active: "Active", paused: "Paused" };

type SchoolRow = AdminData["schools"][number];

/** Schools that have been switched on. New ones wait under Applications. */
export function Schools({ data }: { data: AdminData }) {
  const [search, setSearch] = useState("");
  const waiting = signUps(data).schools.length;
  const open = data.schools.filter(({ status }) => status !== "pending");
  const schools = open
    .filter((row) =>
      matches(search, [row.name, row.town, row.state, row.contact_name, row.phone, row.email]),
    )
    .sort((a, b) => order[a.status] - order[b.status]);
  return (
    <section>
      <h2 className="text-3xl font-bold">Schools and organisations ({schools.length})</h2>
      <p className="mt-2 max-w-2xl text-lg">
        Schools and organisations you have approved.{" "}
        <Link
          to="/admin"
          search={{ section: "applications", show: "schools" }}
          className="font-semibold text-primary underline underline-offset-4"
        >
          {waiting === 1 ? "1 new school is waiting" : `${waiting} new schools are waiting`}
        </Link>{" "}
        under Applications. The site does not take payments.
      </p>
      {open.length ? (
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
        <SchoolList data={data} schools={schools} />
      ) : (
        <p className="mt-6 text-lg">
          {open.length ? "No schools found." : "You have not approved a school yet."}
        </p>
      )}
    </section>
  );
}

/** Used here and under Applications. */
export function SchoolList({ data, schools }: { data: AdminData; schools: SchoolRow[] }) {
  // Under "admin", so it loads again after every change.
  const checks = useQuery({
    queryKey: ["admin", "school-checks"],
    retry: false,
    queryFn: schoolChecks.list,
  });
  return (
    <ul className="mt-6 max-w-4xl divide-y border-y">
      {schools.map((school) => (
        <School
          key={`${school.id}-${school.status}`}
          school={school}
          check={checks.data?.find(({ id }) => id === school.id)}
          students={data.students.filter(({ school_id }) => school_id === school.id).length}
          teachers={
            [...data.teachers.values()].filter(
              ({ school_id, status }) => school_id === school.id && status !== "removed",
            ).length
          }
        />
      ))}
    </ul>
  );
}

function School({
  school,
  check,
  students,
  teachers,
}: {
  check: SchoolCheck | undefined;
  school: AdminData["schools"][number];
  students: number;
  teachers: number;
}) {
  const { busy, error, run } = useAction();
  const [ticked, setTicked] = useState(false);
  const [note, setNote] = useState("");
  const { rejected_at, review_note } = reviewOf(school);
  const fresh = school.status === "pending";
  const more = schoolExtra(school);
  // Schools from before the check was brought in do not need one.
  const needed = school.status === "pending" || (more.check_needed === true && !check);
  const [studentLimit, setStudentLimit] = useState(String(school.student_limit || ""));
  const [teacherLimit, setTeacherLimit] = useState(String(school.teacher_limit || ""));
  const limits = Number(studentLimit) > 0 && Number(teacherLimit) > 0;
  const checked = Boolean(check) || ticked || !needed;
  const ready = limits && (school.status === "active" || checked);
  const save = (p_status: "active" | "paused") =>
    void run(async () => {
      if (p_status === "active" && ticked && !check) {
        const saved = await schoolChecks.save(school.id);
        if (saved.error) return saved;
      }
      return supabase.rpc("admin_set_school", {
        p_school_id: school.id,
        p_status,
        p_student_limit: Number(studentLimit),
        p_teacher_limit: Number(teacherLimit),
      });
    });
  return (
    <li className="py-6">
      <p className="text-xl font-bold">
        {school.name}{" "}
        <span className="ml-1 inline-block rounded-full bg-secondary px-3 py-0.5 font-sans text-sm font-semibold tracking-normal">
          {groupWord(school) === "organisation" ? "Organisation. " : ""}
          {rejected_at ? "Rejected" : label[school.status]}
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
      <dl className="mt-3 grid max-w-3xl gap-1 [&_dd]:inline [&_dd]:break-words [&_dt]:inline [&_dt]:font-semibold">
        {(
          [
            ["Address", more.address],
            ["School’s official phone", more.school_phone],
            ["Website or page", more.website],
            ["Approval number", more.approval_number],
            [
              "Confirmed they may register it",
              more.declared_at ? wat(more.declared_at) : undefined,
            ],
          ] as const
        ).map(([name, value]) => (
          <div key={name}>
            <dt>{name}: </dt>
            <dd>{value || "not given"}</dd>
          </div>
        ))}
        {check ? (
          <div>
            <dt>Checked: </dt>
            <dd>
              {wat(check.at)}
              {check.by ? ` by ${check.by}` : ""}
            </dd>
          </div>
        ) : null}
      </dl>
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
      {rejected_at ? (
        <p className="mt-2 break-words">
          Rejected {wat(rejected_at)}.{review_note ? ` Your note: ${review_note}` : ""}
        </p>
      ) : null}
      {needed && !check ? (
        <div className="mt-4 max-w-2xl">
          <Tick
            label="I called the school and confirmed this person"
            hint="Find the school’s number yourself, such as on its website, signboard or Google Maps. Ask whether this person works there and may register the school."
            checked={ticked}
            onChange={(event) => setTicked(event.target.checked)}
          />
        </div>
      ) : null}
      {fresh && !rejected_at ? (
        <label className="mt-4 block max-w-xl font-semibold">
          Reason, if you reject them (optional)
          <input
            className="mt-2 min-h-12 w-full rounded-xl border-2 border-input bg-background px-4 font-normal"
            maxLength={1000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
      ) : null}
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
            label={fresh ? "Approve" : "Switch on"}
            title={`${fresh ? "Approve" : "Switch on"} ${school.name}?`}
            busy={busy || !ready}
            onConfirm={() => save("active")}
          >
            Do this once you have confirmed the person and agreed a price. The school will get its
            codes for teachers and students.
          </Confirm>
        )}
        {fresh && !rejected_at ? (
          <Confirm
            label="Reject"
            title={`Reject ${school.name}?`}
            busy={busy}
            onConfirm={() => void run(() => rejectSchool(school.id, note))}
          >
            They will see that the school was not approved, with your reason if you wrote one. You
            can approve it later under Rejected.
          </Confirm>
        ) : null}
        <DeleteAccount id={school.owner_id} name={school.name}>
          This removes the school’s account and codes. Its teachers can no longer see students. The
          teachers’ and students’ own accounts stay.
        </DeleteAccount>
      </div>
      {ready ? null : (
        <p className="mt-2 text-muted-foreground">
          {limits
            ? "Tick that you have confirmed this person before you approve the school."
            : "Enter how many students and teachers are allowed before you approve the school."}
        </p>
      )}
      <FormError>{error}</FormError>
    </li>
  );
}
