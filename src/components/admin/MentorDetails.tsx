import { useState } from "react";

import { PersonCard } from "./PersonCard";
import { FormError } from "@/components/account/fields";
import type { AdminData } from "@/lib/account/admin";
import { readCv, useFullApplication } from "@/lib/account/mentor-application";
import { timeName, useMentorTimes } from "@/lib/account/mentor-time";
import { wat } from "@/lib/live/time";

const linkClass = "min-h-11 break-all font-semibold text-primary underline underline-offset-4";

/** Everything in an application. The longer answers are missing for someone who applied before December 2026. */
export function MentorDetails({ mentor }: { mentor: AdminData["mentors"][number] }) {
  const { data: more, isError, isPending } = useFullApplication(mentor.user_id);
  const time = useMentorTimes().data?.[mentor.user_id];
  const rows: [string, string][] = [
    ...(more?.independent
      ? ([["Mentoring with", "Other: not linked to any school or organisation"]] satisfies [
          string,
          string,
        ][])
      : []),
    ...(more
      ? ([
          ["Lives in", `${more.state}, ${more.country}. Time zone: ${more.time_zone}`],
          ["Education", `${more.qualification}. ${more.course}, ${more.institution}`],
          ["Current role", more.current_role_text],
          [
            "Availability",
            `${more.days.join(", ")}. ${more.times.join(", ")}. ${more.hours_per_week} hours a week, up to ${more.max_students} students`,
          ],
        ] satisfies [string, string][])
      : []),
    ...(time ? ([["Would like to mentor for", timeName(time)]] satisfies [string, string][]) : []),
    ["Subjects", mentor.subjects.join(", ")],
    ["Bio", mentor.bio],
    ["Experience", mentor.experience],
    ...(mentor.motivation
      ? ([["Why they want to mentor", mentor.motivation]] satisfies [string, string][])
      : []),
    ...(more
      ? ([
          ["Supporting a student who is falling behind", more.approach],
          ["Confirmations", `All ticked ${wat(more.confirmed_at)}`],
        ] satisfies [string, string][])
      : []),
  ];
  return (
    <div className="mt-4">
      {more ? (
        <img
          src={more.photo}
          alt={mentor.full_name}
          className="mb-4 size-28 rounded-full border object-cover"
        />
      ) : null}
      <div className="mb-3 max-w-3xl">
        <PersonCard id={mentor.user_id} />
      </div>
      <dl className="grid max-w-3xl gap-3 [&_dd]:whitespace-pre-line [&_dd]:break-words [&_dt]:font-semibold">
        {rows.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
        {more?.linkedin ? (
          <div>
            <dt>LinkedIn</dt>
            <dd>
              <a href={more.linkedin} target="_blank" rel="noreferrer" className={linkClass}>
                {more.linkedin}
              </a>
            </dd>
          </div>
        ) : null}
      </dl>
      {more?.has_cv ? <Cv id={mentor.user_id} name={mentor.full_name} /> : null}
      {more ? null : (
        <p className="mt-3 text-muted-foreground">
          {isPending
            ? "Loading the rest of the application…"
            : isError
              ? "We could not load the rest of the application."
              : "They applied with the earlier, shorter form."}
        </p>
      )}
    </div>
  );
}

/** Downloads it, so that a file from a stranger never opens inside this website. */
function Cv({ id, name }: { id: string; name: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const get = async () => {
    setBusy(true);
    setError("");
    try {
      const cv = await readCv(id);
      if (!cv) throw new Error("missing");
      const link = document.createElement("a");
      link.href = cv;
      link.download = `CV ${name.replace(/[^\p{L}\p{N} -]/gu, "")}.pdf`;
      link.click();
    } catch {
      setError("We could not get the CV. Try again.");
    }
    setBusy(false);
  };
  return (
    <div className="mt-3">
      <button type="button" disabled={busy} className={linkClass} onClick={() => void get()}>
        {busy ? "Getting the CV…" : "Download the CV"}
      </button>
      <FormError>{error}</FormError>
    </div>
  );
}
