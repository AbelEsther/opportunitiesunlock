import { format } from "date-fns";
import { useState } from "react";

import { Field, SelectField } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { countImpact, toCsv, type AdminData, type ImpactFilter } from "@/lib/account/admin";
import { jambSubjects } from "@/lib/account/details";
import { site } from "@/lib/site";
import { ENGLISH } from "@/lib/study/subjects";

/** These need scores to be saved to accounts first. Showing 0 would be wrong. */
const NOT_YET = [
  "Students active in the last 7 days",
  "Study plans started and completed",
  "Quizzes completed",
  "Classes attended",
  "Average readiness score compared with the latest score",
] as const;

export function Impact({ data }: { data: AdminData }) {
  const [filter, setFilter] = useState<ImpactFilter>({ from: "", to: "", subject: "" });
  const change = (part: Partial<ImpactFilter>) => setFilter({ ...filter, ...part });
  const rows = countImpact(data, filter);
  const today = format(new Date(), "d MMMM yyyy");
  const about = `Joined ${filter.from || "from the start"} to ${filter.to || "today"}, ${filter.subject || "all subjects"}`;

  const download = () => {
    const csv = toCsv([
      ["Measure", "Number"],
      ...rows,
      ...NOT_YET.map((name) => [name, "Not enough data"] as const),
      ["Filter", about],
      ["Date of report", today],
    ]);
    const address = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = address;
    link.download = `impact-${format(new Date(), "yyyy-MM-dd")}.csv`;
    link.click();
    URL.revokeObjectURL(address);
  };

  return (
    <div>
      <div className="grid max-w-3xl gap-5 sm:grid-cols-3 print:hidden">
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
      <h2 className="mt-10 text-2xl font-bold">{site.shortName} impact summary</h2>
      <p className="mt-1 text-muted-foreground">
        {about}. Report made on {today}.
      </p>
      <dl className="mt-5 max-w-2xl divide-y border-y text-lg">
        {rows.map(([name, count]) => (
          <div key={name} className="flex items-baseline justify-between gap-4 py-3">
            <dt>{name}</dt>
            <dd className="font-display text-3xl font-bold">{count}</dd>
          </div>
        ))}
        {NOT_YET.map((name) => (
          <div key={name} className="flex items-baseline justify-between gap-4 py-3">
            <dt>{name}</dt>
            <dd className="shrink-0 text-base text-muted-foreground">Not enough data</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 max-w-2xl text-muted-foreground print:hidden">
        “Not enough data” means that students’ scores are still kept on their own devices. These
        numbers will appear when scores are saved to accounts.
      </p>
      <div className="mt-8 flex flex-wrap gap-3 print:hidden">
        <button type="button" className={buttonClass("cta")} onClick={download}>
          Download as CSV
        </button>
        <button type="button" className={buttonClass("outline")} onClick={() => window.print()}>
          Print or save as PDF
        </button>
      </div>
    </div>
  );
}
