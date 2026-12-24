import { useState } from "react";

import { buttonClass } from "@/components/site/buttons";
import { supabase } from "@/integrations/supabase/client";
import { schoolExtra } from "@/lib/account/school";
import { friendly } from "@/lib/account/details";
import { kindName } from "@/lib/account/kind";
import { numberOf } from "@/lib/account/number";
import type { Account } from "@/lib/account/use-account";
import { useLogOut } from "@/lib/account/use-log-out";
import { openDisplayPanel } from "@/lib/app/display";
import { site } from "@/lib/site";

import { FormError } from "./fields";
import { MyPerson } from "./PersonFields";
import { PictureEditor } from "./ProfilePicture";

const numberRow = (label: string, person: object): Rows => {
  const number = numberOf(person);
  return number ? [[label, number]] : [];
};

type Rows = readonly (readonly [string, string])[];

/** Only what this type of account has. */
function detailsOf(account: Account): { type: string; rows: Rows } {
  switch (account.status) {
    case "student": {
      const { student } = account;
      return {
        type: kindName.student,
        rows: [
          ...numberRow("Student number", student),
          ["Full name", student.full_name],
          ["We call you", student.preferred_name],
          ["Subjects", student.subjects.join(", ")],
          ["Exam year", String(student.exam_year)],
          ["State", student.state],
        ],
      };
    }
    case "mentor":
      return {
        type: kindName.mentor,
        rows: [
          ...numberRow("Mentor number", account.mentor),
          ["Full name", account.mentor.full_name],
          ["Subjects", account.mentor.subjects.join(", ")],
        ],
      };
    case "school": {
      const { school } = account;
      const more = schoolExtra(school);
      return {
        type: kindName.school,
        rows: [
          ["School", school.name],
          ["Town and state", `${school.town}, ${school.state}`],
          ["Contact", `${school.contact_name}, ${school.contact_role}`],
          ["Phone number", school.phone],
          ...(more.address ? [["School address", more.address] as const] : []),
          ...(more.school_phone ? [["School phone", more.school_phone] as const] : []),
        ],
      };
    }
    case "new":
      return { type: account.admin ? kindName.admin : "not finished", rows: [] };
    default:
      return { type: "", rows: [] };
  }
}

const mail = (subject: string) =>
  `mailto:${site.contactEmail}?subject=${encodeURIComponent(subject)}`;

/** Details, password and display choices. Students see it as Profile inside their dashboard, and mentors as My details. */
export function Settings({
  account,
  title = "Your details",
  more = [],
}: {
  account: Extract<Account, { email: string }>;
  title?: string;
  /** Rows that only the dashboard has loaded. */
  more?: Rows;
}) {
  const logOut = useLogOut();
  const { type, rows } = detailsOf(account);
  return (
    <>
      <PictureEditor account={account} />
      <div className="grid max-w-2xl gap-12 text-lg">
        <section aria-labelledby="details">
          <h2
            id="details"
            className={title === "Your details" ? "text-2xl font-bold" : "text-3xl font-bold"}
          >
            {title}
          </h2>
          <dl className="mt-4 divide-y border-y">
            {[
              ["Type of account", type.replace(/^./, (letter) => letter.toUpperCase())],
              ["Email", account.email],
              ...rows,
              ...more,
            ].map(([label, value]) => (
              <div key={label} className="grid gap-1 py-3 sm:grid-cols-[11rem_minmax(0,1fr)]">
                <dt className="font-semibold">{label}</dt>
                <dd className="whitespace-pre-line break-words">{value}</dd>
              </div>
            ))}
          </dl>
          {rows.length ? (
            <p className="mt-4">
              Is something wrong?{" "}
              <a
                href={mail("Please change my account details")}
                className="font-semibold text-primary underline underline-offset-4"
              >
                Email us
              </a>{" "}
              and we will change it.
            </p>
          ) : null}
        </section>

        <MyPerson
          rules={account.status === "student" ? { from: 10, whatsappOptional: true } : { from: 18 }}
        />

        <Password email={account.email} />

        <section aria-labelledby="display">
          <h2 id="display" className="text-2xl font-bold">
            Display and reading
          </h2>
          <p className="mt-2">
            Change the text size, font, spacing and colours, or have pages read aloud. These are
            saved on your account too.
          </p>
          <button
            type="button"
            className={buttonClass("outline", "mt-4")}
            onClick={openDisplayPanel}
          >
            Open display choices
          </button>
        </section>

        {/* Students log out from the Account menu. Privacy says how to close an account or get a copy. */}
        {account.status === "student" ? null : (
          <section aria-labelledby="leave">
            <h2 id="leave" className="text-2xl font-bold">
              Leaving
            </h2>
            <p className="mt-2">
              Log out if you share this phone or computer.
              {account.status === "new" && account.admin ? null : (
                <>
                  {" "}
                  To close your account, or get a copy of your information,{" "}
                  <a
                    href={mail("My account and information")}
                    className="font-semibold text-primary underline underline-offset-4"
                  >
                    email us
                  </a>
                  .
                </>
              )}
            </p>
            <button
              type="button"
              className={buttonClass("outline", "mt-4")}
              onClick={() => void logOut()}
            >
              {site.logoutLabel}
            </button>
          </section>
        )}
      </div>
    </>
  );
}

function Password({ email }: { email: string }) {
  const [state, setState] = useState<"idle" | "busy" | "asked">("idle");
  const [error, setError] = useState("");
  const ask = async () => {
    setState("busy");
    setError("");
    const result = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (result.error) setError(friendly(result.error));
    setState(result.error ? "idle" : "asked");
  };
  return (
    <section aria-labelledby="password">
      <h2 id="password" className="text-2xl font-bold">
        Password
      </h2>
      <p className="mt-2">We email you a link, so that only you can change it.</p>
      <FormError>{error}</FormError>
      {state === "asked" ? (
        <p role="status" className="mt-4 font-semibold">
          Check your email for the link. Look in your spam folder too.
        </p>
      ) : (
        <button
          type="button"
          className={buttonClass("outline", "mt-4")}
          disabled={state === "busy"}
          onClick={() => void ask()}
        >
          {state === "busy" ? "Sending…" : "Change my password"}
        </button>
      )}
    </section>
  );
}
