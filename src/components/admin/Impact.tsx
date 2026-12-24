import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Field, FormError, SelectField } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { countImpact, type AdminData, type ImpactFilter } from "@/lib/account/admin";
import { friendly, jambSubjects } from "@/lib/account/details";
import { dayText } from "@/lib/account/mentor-asks";
import { nigerianToday, notReady, useResults, type Results } from "@/lib/account/support";
import { printSheet, saveCsv, type Cells } from "@/lib/report-files";
import { site } from "@/lib/site";
import { ENGLISH } from "@/lib/study/subjects";
import { call } from "@/lib/study/sync";

type Part = { heading: string; rows: [string, string | number][] };
/** Showing 0 for something we have not measured would be wrong. */
const none = "Not enough data";

function partsOf({ numbers: n, by }: Results, partner: boolean): Part[] {
  const of = (key: string) => n[key] ?? none;
  const marked = Number(n["places_marked"] ?? 0);
  const rate = marked ? `${Math.round((Number(n["places_present"]) / marked) * 100)}%` : none;
  const first = n["first_average"];
  const latest = n["latest_average"];
  const list = (counts: Results["by"]["state"]): Part["rows"] =>
    Object.entries(counts)
      .sort(([a, x], [b, y]) => (Number(y) || 0) - (Number(x) || 0) || a.localeCompare(b))
      .map(([name, count]) => [name, count ?? none]);
  return [
    {
      heading: "Enrolment",
      rows: [
        ["Approved students", of("enrolled")],
        ["Students with a mentor", of("with_mentor")],
        ["Approved mentors now", of("mentors")],
      ],
    },
    {
      heading: "Taking part",
      rows: [
        ["Students active in the last 7 days", of("active")],
        ["Students with a study plan", of("planned")],
        ["Students who finished their study plan", of("finished_plan")],
        ["Live classes held", of("classes")],
        ["Students who came to a live class", of("in_class")],
        ["Attendance, where it was marked", rate],
        ["Students who took a live quiz", of("in_quiz")],
      ],
    },
    {
      heading: "Progress",
      rows: [
        ["Students who took a full test", of("tested")],
        ["Students with two or more full tests", of("measured")],
        ["Of those, students who improved", of("improved")],
        ["Their average first score", first === null || first === undefined ? none : `${first}%`],
        [
          "Their average latest score",
          latest === null || latest === undefined ? none : `${latest}%`,
        ],
      ],
    },
    {
      heading: "After JAMB",
      rows: [["Admissions we have verified", of("admitted")]],
    },
    ...(partner
      ? [
          { heading: "Students by gender", rows: list(by.gender) },
          { heading: "Students by state", rows: list(by.state) },
          { heading: "Students by subject", rows: list(by.subject) },
        ]
      : []),
  ];
}

const notes = [
  "A full test is the readiness test or a mock exam. Students take these on their own device, without anyone watching.",
  "Attendance leaves out excused students and anyone nobody marked.",
  "An admission is counted only after an administrator has seen proof of it.",
];
const hidden =
  "Numbers from 1 to 4 are shown as <5, so that nobody can be recognised. Averages need at least 5 students.";

/** The programme’s results. `partner` is the version that is safe to give to someone outside. */
export function Impact({ data, partner = false }: { data: AdminData; partner?: boolean }) {
  const [filter, setFilter] = useState<ImpactFilter>({ from: "", to: "", subject: "" });
  const change = (part: Partial<ImpactFilter>) => setFilter({ ...filter, ...part });
  const queries = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const used = Object.fromEntries(Object.entries(filter).filter(([, value]) => value));
  const query = useResults(used, partner);
  const title = partner ? `${site.name} programme results` : `${site.name} impact summary`;
  const about = `Joined ${filter.from ? dayText(filter.from) : "from the start"} to ${filter.to ? dayText(filter.to) : "today"}, ${filter.subject || "all subjects"}`;
  const today = dayText(nigerianToday());
  const signUps: Part = {
    heading: "Everyone who signed up",
    rows: countImpact(data, filter).map(([name, count]) => [name, count]),
  };
  const build = (results: Results) => [...(partner ? [] : [signUps]), ...partsOf(results, partner)];
  const explain = [...notes, ...(partner ? [hidden] : [])];

  const download = async (p_format: "csv" | "pdf") => {
    setBusy(true);
    setError("");
    try {
      const parts = build(
        await call<Results>("programme_results", {
          p_filters: used,
          p_public: partner,
          p_format,
        }),
      );
      if (p_format === "csv") {
        const rows: Cells = [
          ["Part", "Measure", "Number"],
          ...parts.flatMap(({ heading, rows: lines }) =>
            lines.map(([name, count]) => [heading, name, count]),
          ),
          ["About", "Filter", about],
          ["About", "Date of report", today],
          ...explain.map((note) => ["About", "Note", note]),
        ];
        saveCsv(rows, `${partner ? "partner-report" : "impact"}-${nigerianToday()}`);
      } else
        printSheet({
          title,
          facts: [`By ${site.owner}`, about, `Made on ${today}`],
          tables: parts.map(({ heading, rows }) => ({ heading, rows })),
          notes: explain,
        });
      await queries.invalidateQueries({ queryKey: ["admin", "admin_downloads"] });
    } catch (caught) {
      setError(friendly(caught as Error));
    }
    setBusy(false);
  };

  return (
    <section aria-labelledby="impact">
      <h2 id="impact" className="text-3xl font-bold">
        {partner ? "Partner report" : "Impact"}
      </h2>
      <p className="mb-6 mt-2 max-w-3xl text-lg">
        {partner
          ? "Results you can give to donors and partners. It has totals only: no names, contact details, schools or mentors."
          : "How the programme is doing, for your own team. It has totals only."}
      </p>
      <div className="grid max-w-3xl gap-5 sm:grid-cols-3">
        <Field
          label="Joined from"
          type="date"
          value={filter.from}
          onChange={(event) => change({ from: event.target.value })}
        />
        <Field
          label="Joined to"
          type="date"
          value={filter.to}
          onChange={(event) => change({ to: event.target.value })}
        />
        <SelectField
          label="Subject"
          value={filter.subject}
          onChange={(event) => change({ subject: event.target.value })}
        >
          <option value="">All subjects</option>
          {[ENGLISH, ...jambSubjects].map((name) => (
            <option key={name}>{name}</option>
          ))}
        </SelectField>
      </div>
      <h3 className="mt-10 text-2xl font-bold">{title}</h3>
      <p className="mt-1 text-muted-foreground">
        {about}. Report made on {today}.
      </p>
      {/* Until the database part is there, the sign-up numbers still show, as before. */}
      {(query.data ? build(query.data) : partner ? [] : [signUps]).map(({ heading, rows }) => (
        <div key={heading} className="mt-7 max-w-2xl">
          <h4 className="text-lg font-bold">{heading}</h4>
          {rows.length ? (
            <dl className="mt-2 divide-y border-y text-lg">
              {rows.map(([name, count]) => (
                <div key={name} className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="min-w-0 break-words">{name}</dt>
                  <dd
                    className={
                      count === none
                        ? "shrink-0 text-base text-muted-foreground"
                        : "shrink-0 font-display text-2xl font-bold"
                    }
                  >
                    {count}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-2">{none}</p>
          )}
        </div>
      ))}
      {query.isError ? (
        <p className="mt-6 text-lg">{notReady(query.error)}</p>
      ) : !query.data ? (
        <Loading />
      ) : (
        <>
          <ul className="mt-6 grid max-w-2xl list-disc gap-1 pl-5 text-muted-foreground">
            {explain.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy}
              className={buttonClass("cta")}
              onClick={() => void download("pdf")}
            >
              Print or save as PDF
            </button>
            <button
              type="button"
              disabled={busy}
              className={buttonClass("outline")}
              onClick={() => void download("csv")}
            >
              Download as CSV
            </button>
          </div>
        </>
      )}
      <FormError>{error}</FormError>
    </section>
  );
}
