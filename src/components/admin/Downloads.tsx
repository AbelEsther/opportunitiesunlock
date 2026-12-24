import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Field, FormError, SelectField } from "@/components/account/fields";
import { Tick } from "@/components/live/parts";
import { smallButton } from "@/components/site/Mailbox";
import { Loading } from "@/components/study/StudyPage";
import type { AdminData } from "@/lib/account/admin";
import { friendly, jambSubjects } from "@/lib/account/details";
import { OURS } from "@/lib/account/groups";
import { dayText } from "@/lib/account/mentor-asks";
import { useAdminAccess } from "@/lib/account/security";
import {
  nigerianToday,
  notReady,
  reports,
  useDownloads,
  useReport,
  type Download,
} from "@/lib/account/support";
import { wat } from "@/lib/live/time";
import { printSheet, saveCsv, saveExcel, type Cells } from "@/lib/report-files";
import { site } from "@/lib/site";
import { ENGLISH } from "@/lib/study/subjects";
import { call } from "@/lib/study/sync";

import { plural } from "./board";
import { withNumber } from "./PeopleDesk";

const none = { from: "", to: "", subject: "", mentor: "", group: "", status: "" };
/** An empty box would look like zero, so anything we do not have says so. */
const show = (value: string | number | null | undefined) => value ?? "Not recorded";

export function Downloads({ data }: { data: AdminData }) {
  const owner = useAdminAccess().data?.super === true;
  const queries = useQueryClient();
  const [kind, setKind] = useState("students");
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const [filters, setFilters] = useState(none);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const report = reports[kind]!;
  const people = kind === "students" || kind === "mentors";
  const chosen =
    picked[kind] ??
    report.columns.filter((one) => !one.extra && !one.contact).map(({ key }) => key);
  // In the order of the list, however they were ticked.
  const columns = report.columns.filter(({ key }) => chosen.includes(key));
  const used = Object.fromEntries(
    Object.entries(filters).filter(([key, value]) => value && (people || key !== "status")),
  );
  const preview = useReport(
    kind,
    columns.map(({ key }) => key),
    used,
  );
  const set = (part: Partial<typeof none>) => setFilters({ ...filters, ...part });
  const tick = (key: string, on: boolean) =>
    setPicked({ ...picked, [kind]: on ? [...chosen, key] : chosen.filter((one) => one !== key) });
  const facts = [
    `Period: ${filters.from ? dayText(filters.from) : "the start"} to ${filters.to ? dayText(filters.to) : "today"}`,
    ...(filters.subject ? [`Subject: ${filters.subject}`] : []),
    ...(filters.mentor
      ? [`Mentor: ${data.mentors.find((row) => row.user_id === filters.mentor)?.full_name ?? ""}`]
      : []),
    ...(filters.group
      ? [
          `Group: ${filters.group === OURS ? site.owner : (data.schools.find((row) => row.id === filters.group)?.name ?? "")}`,
        ]
      : []),
    ...(people && filters.status ? [`Account: ${filters.status}`] : []),
  ];

  const download = async (p_format: "csv" | "excel" | "pdf") => {
    setBusy(true);
    setError("");
    try {
      const { rows, total } = await call<{
        total: number;
        rows: Record<string, string | number | null>[];
      }>("admin_report", {
        p_kind: kind,
        p_columns: columns.map(({ key }) => key),
        p_filters: used,
        p_format,
      });
      const head = columns.map(({ name }) => name);
      const cells: Cells = rows.map((row) => columns.map(({ key }) => show(row[key])));
      const name = `${kind}-report-${nigerianToday()}`;
      const made = `Made on ${dayText(nigerianToday())}. ${plural(total, "record")}.`;
      if (p_format === "csv") saveCsv([head, ...cells], name);
      else if (p_format === "excel") saveExcel([head, ...cells], name);
      else
        printSheet({
          title: `${report.name} report`,
          facts: [...facts, made],
          tables: [{ head, rows: cells }],
          wide: true,
        });
      await queries.invalidateQueries({ queryKey: ["admin", "admin_downloads"] });
    } catch (caught) {
      setError(friendly(caught as Error));
    }
    setBusy(false);
  };

  return (
    <>
      <section aria-labelledby="downloads">
        <h2 id="downloads" className="text-3xl font-bold">
          Download a report
        </h2>
        <p className="mb-6 mt-2 max-w-3xl text-lg">
          Choose what goes in. Contact details are left out unless you add them, and every download
          is recorded. Passwords, chats and safeguarding reports are never included.
        </p>
        <div className="grid max-w-4xl gap-8">
          <SelectField
            label="Report"
            value={kind}
            onChange={(event) => {
              setKind(event.target.value);
              setError("");
            }}
          >
            {Object.entries(reports).map(([key, { name }]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </SelectField>
          <p className="-mt-6 text-muted-foreground">{report.about}</p>
          <fieldset>
            <legend className="text-xl font-bold">Filters</legend>
            <div className="mt-3 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <Field
                label="From"
                type="date"
                max={filters.to || undefined}
                value={filters.from}
                onChange={(event) => set({ from: event.target.value })}
              />
              <Field
                label="To"
                type="date"
                min={filters.from || undefined}
                value={filters.to}
                onChange={(event) => set({ to: event.target.value })}
              />
              <SelectField
                label="Subject"
                value={filters.subject}
                onChange={(event) => set({ subject: event.target.value })}
              >
                <option value="">All subjects</option>
                {[ENGLISH, ...jambSubjects].map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </SelectField>
              <SelectField
                label="Mentor"
                value={filters.mentor}
                onChange={(event) => set({ mentor: event.target.value })}
              >
                <option value="">All mentors</option>
                {data.mentors.map((row) => (
                  <option key={row.user_id} value={row.user_id}>
                    {withNumber(row)}
                  </option>
                ))}
              </SelectField>
              <SelectField
                label="Group"
                value={filters.group}
                onChange={(event) => set({ group: event.target.value })}
              >
                <option value="">All groups</option>
                <option value={OURS}>{site.owner}</option>
                {data.schools.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </SelectField>
              {people ? (
                <SelectField
                  label="Account"
                  value={filters.status}
                  onChange={(event) => set({ status: event.target.value })}
                >
                  <option value="">All accounts</option>
                  {["Approved", "Waiting", "Rejected", "Paused"].map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </SelectField>
              ) : null}
            </div>
            {people ? (
              <p className="mt-3 text-muted-foreground">
                The dates choose which classes, quizzes and scores are counted. Everyone who matches
                the other filters is listed.
              </p>
            ) : null}
          </fieldset>
          <fieldset>
            <legend className="text-xl font-bold">Information to include</legend>
            <div className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
              {report.columns
                .filter((one) => !one.contact)
                .map(({ key, name }) => (
                  <Tick
                    key={key}
                    label={name}
                    checked={chosen.includes(key)}
                    onChange={(event) => tick(key, event.target.checked)}
                  />
                ))}
            </div>
            {report.columns.some((one) => one.contact) ? (
              <div className="mt-6 rounded-2xl border-2 border-foreground p-5">
                <p className="font-semibold">Contact details</p>
                {owner ? (
                  <>
                    <p className="mb-3">
                      Many students are under 18. Add these only if you need them, keep the file
                      safe, and delete it when you finish.
                    </p>
                    <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                      {report.columns
                        .filter((one) => one.contact)
                        .map(({ key, name }) => (
                          <Tick
                            key={key}
                            label={name}
                            checked={chosen.includes(key)}
                            onChange={(event) => tick(key, event.target.checked)}
                          />
                        ))}
                    </div>
                  </>
                ) : (
                  <p>
                    Only the Super Admin can download emails, phone numbers and parents’ details.
                  </p>
                )}
              </div>
            ) : null}
          </fieldset>
        </div>
        <div className="mt-8" aria-live="polite">
          <h3 className="text-xl font-bold">Preview</h3>
          {!columns.length ? (
            <p className="mt-2">Choose at least one thing to include.</p>
          ) : preview.isError ? (
            <p className="mt-2">{notReady(preview.error)}</p>
          ) : !preview.data ? (
            <Loading />
          ) : (
            <>
              <p className="mt-2 text-lg">
                <strong>{plural(preview.data.total, "record")}</strong>
                {preview.data.total > 5 ? ". The first 5 are below." : "."}
              </p>
              {preview.data.rows.length ? (
                <div
                  className="mt-3 overflow-x-auto rounded-2xl border"
                  tabIndex={0}
                  role="region"
                  aria-label="Preview of the report"
                >
                  <table className="w-max min-w-full text-left text-sm">
                    <thead className="bg-tint">
                      <tr>
                        {columns.map(({ key, name }) => (
                          <th key={key} scope="col" className="whitespace-nowrap px-3 py-2">
                            {name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {preview.data.rows.map((row, index) => (
                        <tr key={index}>
                          {columns.map(({ key }) => (
                            <td key={key} className="max-w-60 px-3 py-2 align-top">
                              {show(row[key])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </>
          )}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          {(
            [
              ["excel", "Download for Excel"],
              ["csv", "Download as CSV"],
              ["pdf", "Print or save as PDF"],
            ] as const
          ).map(([format, label]) => (
            <button
              key={format}
              type="button"
              disabled={busy || !preview.data?.total}
              className={smallButton(format === "excel" ? "cta" : "outline", "disabled:opacity-60")}
              onClick={() => void download(format)}
            >
              {label}
            </button>
          ))}
        </div>
        <FormError>{error}</FormError>
      </section>
      <History />
    </>
  );
}

const special: Record<string, string> = {
  full_export: "Every student’s full details",
  partner: "Partner report",
  impact: "Impact summary",
};
const filterNames: Record<string, string> = {
  from: "from",
  to: "to",
  subject: "subject",
  mentor: "mentor",
  group: "group",
  status: "account",
};

/** Written by the database for each download. Nobody can change or delete it. */
function History() {
  const { data, isError, error } = useDownloads();
  const [all, setAll] = useState(false);
  const about = ({ kind, columns }: Download) =>
    kind === "partner" || kind === "impact"
      ? "Totals only, with no names"
      : kind === "full_export"
        ? "All columns, with contact details"
        : columns
            .map((key) => reports[kind]?.columns.find((one) => one.key === key)?.name ?? key)
            .join(", ");
  return (
    <section aria-labelledby="history" className="mt-14 border-t pt-10">
      <h2 id="history" className="text-2xl font-bold">
        Download history
      </h2>
      <p className="mb-4 mt-2 max-w-3xl">
        Who downloaded what, and when. Nobody can change or delete this list.
      </p>
      {isError ? (
        <p>{notReady(error)}</p>
      ) : !data ? (
        <Loading />
      ) : !data.length ? (
        <p className="text-lg">Nothing has been downloaded yet.</p>
      ) : (
        <>
          <ul className="max-w-4xl divide-y border-y">
            {data.slice(0, all ? undefined : 20).map((row) => (
              <li key={`${row.at}${row.by_email}`} className="grid gap-1 py-4">
                <p className="break-words text-lg">
                  <strong>{special[row.kind] ?? reports[row.kind]?.name ?? row.kind}</strong> by{" "}
                  {row.by_email}
                </p>
                <p className="text-muted-foreground">
                  {wat(row.at)}. {row.format === "excel" ? "Excel" : row.format.toUpperCase()}
                  {row.rows === null ? "" : `, ${plural(row.rows, "record")}`}.
                  {row.contact ? " Included contact details." : ""}
                </p>
                <p className="break-words">{about(row)}.</p>
                {Object.keys(row.filters).length ? (
                  <p className="break-words">
                    Filters:{" "}
                    {Object.entries(row.filters)
                      .map(([key, value]) => `${filterNames[key] ?? key} ${value}`)
                      .join(", ")}
                    .
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
          {data.length > 20 && !all ? (
            <button
              type="button"
              className={smallButton("outline", "mt-4")}
              onClick={() => setAll(true)}
            >
              Show all
            </button>
          ) : null}
        </>
      )}
    </section>
  );
}
