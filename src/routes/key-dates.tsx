import { createFileRoute, Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { useEffect, useState } from "react";

import { OfficialLink } from "@/components/site/OfficialLink";
import { TextPage } from "@/components/site/TextPage";
import { countdown, datesSource, dateText, keyDates } from "@/lib/jamb/dates";
import { cn } from "@/lib/utils";
import { site } from "@/lib/site";

const title = `Key dates | ${site.name}`;
const description =
  "JAMB 2027 registration, mock exam, main exam and results dates, with countdowns.";

export const Route = createFileRoute("/key-dates")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: KeyDates,
});

function KeyDates() {
  // The countdown depends on the student's own clock, so it appears once the page has loaded.
  const [today, setToday] = useState<Date | null>(null);
  useEffect(() => setToday(new Date()), []);
  return (
    <TextPage title="Key dates for JAMB 2027">
      <ol className="border-l-4 border-secondary">
        {keyDates.map((date) => {
          const left = today ? countdown(date, today) : null;
          return (
            <li key={date.id} className="relative pb-10 pl-8 last:pb-0">
              <span
                className={cn(
                  "arch absolute -left-3 top-0.5 h-7 w-5",
                  left === "Finished" || !date.start ? "bg-tint-strong" : "bg-primary",
                )}
                aria-hidden="true"
              />
              <h2 className="!mt-0">{date.title}</h2>
              <p className="mt-1 font-semibold">{dateText(date)}</p>
              <p className="mt-2 flex flex-wrap gap-2 text-base">
                <span className="rounded-full bg-secondary px-3 py-1 font-semibold">
                  {date.start ? "Confirmed" : "Not yet announced"}
                </span>
                {left ? <span className="px-1 py-1 font-semibold">{left}</span> : null}
              </p>
              <p className="mt-2 text-muted-foreground">{date.note}</p>
            </li>
          );
        })}
      </ol>
      <p>
        Source: <OfficialLink href={datesSource.url}>{datesSource.name}</OfficialLink>. We last
        checked it on {format(parseISO(datesSource.checked), "d MMMM yyyy")}. JAMB can change dates,
        so always check its website too.
      </p>
      <p>
        Confirmed dates also appear in the month view of your{" "}
        <Link to="/study-plan">study plan</Link>.
      </p>
    </TextPage>
  );
}
