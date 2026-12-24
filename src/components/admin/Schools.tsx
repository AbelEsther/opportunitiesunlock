import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { Field, FormError } from "@/components/account/fields";
import { matches } from "@/components/admin/SearchBox";
import { Ask } from "@/components/admin/Ask";
import { Card } from "@/components/admin/Choose";
import { DeleteAccount } from "@/components/admin/DeleteAccount";
import { GroupPeople } from "@/components/admin/GroupPeople";
import { NewSchool } from "@/components/admin/NewSchool";
import { Tick } from "@/components/live/parts";
import {
  Mailbox,
  PaneBody,
  PaneHead,
  smallButton,
  useOpenMail,
  type MailItem,
} from "@/components/site/Mailbox";
import { supabase } from "@/integrations/supabase/client";
import type { AdminData } from "@/lib/account/admin";
import { groupWord, schoolChecks, schoolExtra, type SchoolCheck } from "@/lib/account/school";
import { change } from "@/lib/account/groups";
import { signUps } from "@/lib/account/sign-ups";
import { wat } from "@/lib/live/time";

import { PersonCard } from "./PersonCard";
import { plural } from "./board";
import { Confirm, useAction } from "./People";

const order = { pending: 0, active: 1, paused: 2 };
const label = { pending: "Waiting for you", active: "Active", paused: "Paused" };

export type SchoolRow = AdminData["schools"][number];
const NEW = "new";

/** Schools that have been switched on. New ones that registered themselves wait under Applications. */
export function Schools({ data }: { data: AdminData }) {
  const [open, setOpen] = useOpenMail();
  const [search, setSearch] = useState("");
  // Just added with an admin’s email, so its page sends the invitation once.
  const [fresh, setFresh] = useState<string | null>(null);
  const waiting = signUps(data).schools.length;
  const news = useSchoolNews(data);
  const rows = data.schools.filter(({ status }) => status !== "pending");
  const shown = rows
    .filter((row) =>
      matches(search, [row.name, row.town, row.state, row.contact_name, row.phone, row.email]),
    )
    .sort((a, b) => order[a.status] - order[b.status]);
  const chosen = rows.find(({ id }) => id === open);
  return (
    <section aria-labelledby="schools">
      <h2 id="schools" className="text-3xl font-bold">
        Schools and organisations ({rows.length})
      </h2>
      <p className="mb-5 mt-2 max-w-3xl">
        Open one to manage its admins, mentors and students.{" "}
        <Link
          to="/admin"
          search={{ section: "applications", kind: "school" }}
          className="font-semibold text-primary underline underline-offset-4"
        >
          {waiting === 1 ? "1 new school is waiting" : `${waiting} new schools are waiting`}
        </Link>{" "}
        under Applications.
      </p>
      <Mailbox
        label="Schools and organisations"
        items={shown.map((row): MailItem => {
          const { students, teachers } = news(row);
          return {
            id: row.id,
            name: row.name,
            about: `${groupWord(row) === "organisation" ? "Organisation" : "School"}, ${row.town}`,
            preview: `${plural(students, "student")}, ${plural(teachers, "mentor")}`,
            at: row.created_at,
            ...(row.status === "active"
              ? {}
              : { flag: { text: label[row.status], tone: "plain" as const } }),
          };
        })}
        open={open}
        onOpen={setOpen}
        search={{ label: "Search schools", value: search, onChange: setSearch }}
        empty="None yet."
        placeholder="Choose a school or organisation, or add one."
        actions={
          <button type="button" className={smallButton("cta")} onClick={() => setOpen(NEW)}>
            Add a school or organisation
          </button>
        }
      >
        {open === NEW ? (
          <NewSchool
            onBack={() => setOpen(null)}
            onDone={(id, invited) => {
              if (invited) setFresh(id);
              setOpen(id);
            }}
          />
        ) : chosen ? (
          <School
            key={`${chosen.id}-${chosen.status}`}
            data={data}
            school={chosen}
            news={news(chosen)}
            emailNow={fresh === chosen.id}
            onEmailed={() => setFresh(null)}
            onBack={() => setOpen(null)}
          />
        ) : null}
      </Mailbox>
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
        {school.email ? `, ${school.email}` : ""}.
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
      {school.owner_id ? (
        <div className="mt-4 border-t pt-4">
          <h4 className="mb-3 font-bold">The main admin</h4>
          <PersonCard id={school.owner_id} />
        </div>
      ) : null}
      <p className="mt-1">
        {plural(students, "student")} and {plural(teachers, "teacher")} joined.
      </p>
    </>
  );
}

function School({
  data,
  school,
  news,
  emailNow,
  onEmailed,
  onBack,
}: {
  data: AdminData;
  school: SchoolRow;
  news: SchoolNews;
  emailNow: boolean;
  onEmailed: () => void;
  onBack: () => void;
}) {
  const { busy, error, ready, save, form } = useSchoolSwitch(school, news);
  const active = school.status === "active";
  return (
    <>
      <PaneHead
        name={school.name}
        about={`${groupWord(school) === "organisation" ? "Organisation" : "School"}. ${label[school.status]}`}
        onBack={onBack}
        actions={
          <>
            <Confirm
              quiet={active}
              label={active ? "Pause" : "Switch on"}
              title={`${active ? "Pause" : "Switch on"} ${school.name}?`}
              busy={busy || (!active && !ready)}
              onConfirm={() => save(active ? "paused" : "active")}
            >
              {active
                ? "Its admins and mentors will not be able to see any students until you switch it on again."
                : "Its admins and mentors will be able to see their students again."}
            </Confirm>
            <DeleteSchool school={school} />
          </>
        }
      />
      <PaneBody label="School or organisation">
        <FormError>{error}</FormError>
        <GroupPeople data={data} school={school} emailNow={emailNow} onEmailed={onEmailed} />
        <Card title="Limits">
          {form}
          {active ? (
            <button
              type="button"
              className={smallButton("cta", "mt-4 disabled:opacity-60")}
              disabled={busy || !ready}
              onClick={() => save("active")}
            >
              Save limits
            </button>
          ) : null}
        </Card>
        <Card title="Details">
          <SchoolFacts school={school} news={news} />
          {school.owner_id ? (
            <Link
              to="/admin"
              search={{ section: "applications", show: "approved", open: `g-${school.id}` }}
              className="mt-3 inline-block font-semibold text-primary underline underline-offset-4"
            >
              Change the decision to approve it
            </Link>
          ) : null}
        </Card>
      </PaneBody>
    </>
  );
}

export function DeleteSchool({ school }: { school: SchoolRow }) {
  const { busy, error, run } = useAction();
  const what =
    "This removes the account and codes. Its mentors can no longer see students. The mentors’ and students’ own accounts stay.";
  return school.owner_id ? (
    <DeleteAccount id={school.owner_id} name={school.name}>
      {what}
    </DeleteAccount>
  ) : (
    <>
      <Ask
        label="Delete"
        title={`Delete ${school.name}?`}
        busy={busy}
        onYes={() => void run(() => change("admin_delete_empty_school", { p_school: school.id }))}
      >
        {what} This cannot be undone.
      </Ask>
      <FormError>{error}</FormError>
    </>
  );
}
