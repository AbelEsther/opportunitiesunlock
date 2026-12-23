import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { FormError } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { supabase } from "@/integrations/supabase/client";
import { friendly } from "@/lib/account/details";
import { kindName } from "@/lib/account/kind";
import { useAccount, type Account } from "@/lib/account/use-account";
import { useLogOut } from "@/lib/account/use-log-out";
import { openDisplayPanel } from "@/lib/app/display";
import { site } from "@/lib/site";

const title = `Settings | ${site.name}`;
const description = "Your details, password and display choices.";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title },
      { name: "robots", content: "noindex" },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

type Rows = readonly (readonly [string, string])[];

/** Only what this type of account has. */
function detailsOf(account: Account): { type: string; rows: Rows } {
  switch (account.status) {
    case "student": {
      const { student } = account;
      return {
        type: kindName.student,
        rows: [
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
          ["Full name", account.mentor.full_name],
          ["Subjects", account.mentor.subjects.join(", ")],
        ],
      };
    case "school": {
      const { school } = account;
      return {
        type: kindName.school,
        rows: [
          ["School", school.name],
          ["Town and state", `${school.town}, ${school.state}`],
          ["Contact", `${school.contact_name}, ${school.contact_role}`],
          ["Phone number", school.phone],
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

function SettingsPage() {
  const account = useAccount();
  return (
    <StudyPage title={site.settingsLabel}>
      {"email" in account ? (
        <Settings account={account} />
      ) : account.status === "unreachable" ? (
        <div>
          <p className="text-lg">We could not load your account. Check your connection.</p>
          <button type="button" className={buttonClass("cta", "mt-6")} onClick={account.retry}>
            Try again
          </button>
        </div>
      ) : (
        <Loading />
      )}
    </StudyPage>
  );
}

function Settings({ account }: { account: Extract<Account, { email: string }> }) {
  const logOut = useLogOut();
  const { type, rows } = detailsOf(account);
  return (
    <div className="grid max-w-2xl gap-12 text-lg">
      <section aria-labelledby="details">
        <h2 id="details" className="text-2xl font-bold">
          Your details
        </h2>
        <dl className="mt-4 divide-y border-y">
          {[
            ["Type of account", type.replace(/^./, (letter) => letter.toUpperCase())],
            ["Email", account.email],
            ...rows,
          ].map(([label, value]) => (
            <div key={label} className="grid gap-1 py-3 sm:grid-cols-[11rem_minmax(0,1fr)]">
              <dt className="font-semibold">{label}</dt>
              <dd className="break-words">{value}</dd>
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

      <Password email={account.email} />

      <section aria-labelledby="display">
        <h2 id="display" className="text-2xl font-bold">
          Display and reading
        </h2>
        <p className="mt-2">
          Change the text size, font, spacing and colours, or have pages read aloud. These are saved
          on your account too.
        </p>
        <button type="button" className={buttonClass("outline", "mt-4")} onClick={openDisplayPanel}>
          Open display choices
        </button>
      </section>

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
    </div>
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
