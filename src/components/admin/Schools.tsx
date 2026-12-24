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
import { signUps } from "@/lib/account/sign-ups";
import { wat } from "@/lib/live/time";

import { plural } from "./board";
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
          search={{ section: "applications", kind: "school" }}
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

/** Who joined it, and whether its school was called. Used here and under Applications. */
export function useSchoolNews(data: AdminData) {
  // Under "admin", so it loads again after every change.
  const checks = useQuery({
    queryKey: ["admin", "school-checks"],
    retry: false,
    queryFn: schoolChecks.list,
  });
  return (school: SchoolRow): SchoolNews => ({
    check: checks.data?.find(({ id }) => id === school.id),
    students: data.students.filter(({ school_id }) => school_id === school.id).length,
    teachers: [...data.teachers.values()].filter(
      ({ school_id, status }) => school_id === school.id && status !== "removed",
    ).length,
  });
}
export type SchoolNews = { check: SchoolCheck | undefined; students: number; teachers: number };

function SchoolList({ data, schools }: { data: AdminData; schools: SchoolRow[] }) {
  const news = useSchoolNews(data);
  return (
    <ul className="mt-6 max-w-4xl divide-y border-y">
      {schools.map((school) => (
        <School key={`${school.id}-${school.status}`} school={school} news={news(school)} />
      ))}
    </ul>
  );
}

/** Switching a school on needs its limits and, for a new one, a call to the school. */
export function useSchoolSwitch(school: SchoolRow, { check }: SchoolNews) {
  const { busy, error, run } = useAction();
  const [ticked, setTicked] = useState(false);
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
  const word = groupWord(school);
  const form = (
    <>
      <div className="grid max-w-md grid-cols-2 items-end gap-4">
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
      {needed && !check ? (
        <div className="mt-4 max-w-2xl">
          <Tick
            label={`I called the ${word} and confirmed this person`}
            hint={`Find the ${word}’s number yourself, such as on its website, signboard or Google Maps. Ask whether this person works there and may register it.`}
            checked={ticked}
            onChange={(event) => setTicked(event.target.checked)}
          />
        </div>
      ) : null}
      {ready ? null : (
        <p className="mt-2 text-muted-foreground">
          {limits
            ? "Tick that you have confirmed this person before you approve it."
            : "Enter how many students and teachers are allowed before you approve it."}
        </p>
      )}
    </>
  );
  return { busy, error, run, ready, save, form };
}

export function SchoolFacts({ school, news }: { school: SchoolRow; news: SchoolNews }) {
  const { check, students, teachers } = news;
  const more = schoolExtra(school);
  return (
    <>
      <p className="break-words text-muted-foreground">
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
            ["Official phone", more.school_phone],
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
        {plural(students, "student")} and {plural(teachers, "teacher")} joined.
      </p>
    </>
  );
}

function School({ school, news }: { school: SchoolRow; news: SchoolNews }) {
  const { busy, error, ready, save, form } = useSchoolSwitch(school, news);
  const active = school.status === "active";
  return (
    <li className="py-6">
      <p className="mb-1 text-xl font-bold">
        {school.name}{" "}
        <span className="ml-1 inline-block rounded-full bg-secondary px-3 py-0.5 font-sans text-sm font-semibold tracking-normal">
          {groupWord(school) === "organisation" ? "Organisation. " : ""}
          {label[school.status]}
        </span>
      </p>
      <SchoolFacts school={school} news={news} />
      <div className="mt-4">{form}</div>
      <div className="mt-4 flex flex-wrap gap-3">
        {active ? (
          <button
            type="button"
            className={buttonClass("cta", "min-h-11 disabled:opacity-60")}
            disabled={busy || !ready}
            onClick={() => save("active")}
          >
            Save limits
          </button>
        ) : null}
        <Confirm
          quiet={active}
          label={active ? "Pause" : "Switch on"}
          title={`${active ? "Pause" : "Switch on"} ${school.name}?`}
          busy={busy || (!active && !ready)}
          onConfirm={() => save(active ? "paused" : "active")}
        >
          {active
            ? "The school and its teachers will not be able to see any students until you switch it on again."
            : "The school and its teachers will be able to see their students again."}
        </Confirm>
        <Link
          to="/admin"
          search={{ section: "applications", show: "approved", open: `g-${school.id}` }}
          className={buttonClass("outline", "min-h-11 px-5")}
        >
          Change decision
        </Link>
        <DeleteAccount id={school.owner_id} name={school.name}>
          {deleteSchool}
        </DeleteAccount>
      </div>
      <FormError>{error}</FormError>
    </li>
  );
}
export const deleteSchool =
  "This removes the school’s account and codes. Its teachers can no longer see students. The teachers’ and students’ own accounts stay.";
