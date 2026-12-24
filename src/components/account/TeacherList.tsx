import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Confirm } from "@/components/live/Confirm";
import { buttonClass } from "@/components/site/buttons";
import { isMissing } from "@/lib/live/api";
import { teacherList, useAccountAction, type Invite } from "@/lib/account/school";
import { rowProblem, type MentorRow } from "@/lib/account/spreadsheet";
import { site } from "@/lib/site";

import { FormError } from "./fields";
import { SheetUpload } from "./SheetUpload";

/** A school adds its teachers from a spreadsheet. They join with those emails, and need no code. */
export function TeacherList({
  school,
  room,
  admin,
}: {
  school: string;
  room: number;
  /** For our administrators, who can add to the list of any school or organisation. */
  admin?: { id: string; invites: Invite[]; onChange: () => Promise<unknown> };
}) {
  const invites = useQuery({
    queryKey: ["account", "school-invites"],
    enabled: !admin,
    retry: (count, error) => count < 1 && !isMissing(error),
    queryFn: teacherList.invites,
  });
  const { busy, error, run: change } = useAccountAction();
  const run: typeof change = async (action) => {
    const done = await change(action);
    if (done) await admin?.onChange();
    return done;
  };
  const [rows, setRows] = useState<MentorRow[]>([]);
  const [note, setNote] = useState("");
  // The database part has not been added yet.
  if (isMissing(invites.error)) return null;

  const waiting = admin?.invites ?? invites.data ?? [];
  const checked = rows.map((row) => ({ row, problem: rowProblem(row, rows) }));
  const good = checked.filter(({ problem }) => !problem).map(({ row }) => row);
  const fresh = good.filter(({ email }) => !waiting.some((invite) => invite.email === email));
  const left = room - waiting.length;

  const add = async () => {
    if (await run(() => (admin ? teacherList.addTo(admin.id, good) : teacherList.add(good)))) {
      setRows([]);
      setNote(
        `${good.length} ${good.length === 1 ? "teacher is" : "teachers are"} on your list. Now send them the message below.`,
      );
    }
  };
  const message = `${school} has added you as a teacher on ${site.name}, a website that helps students prepare for JAMB.

1. Go to ${window.location.origin}/join?as=mentor&with=school
2. Create your account with this email address. It must be the same one.
3. Check your details, and you will join the school straight away.`;
  const copy = (text: string, done: string) =>
    void navigator.clipboard.writeText(text).then(
      () => setNote(done),
      () => setNote("We could not copy it. Select the text and copy it yourself."),
    );

  return (
    <div className="mt-6 max-w-4xl rounded-2xl bg-tint p-5">
      <h3 className="text-xl font-bold">Add {admin ? "" : "your "}teachers from an Excel file</h3>
      <p className="mt-2 max-w-2xl">
        List each teacher’s full name, email and subjects. When a teacher creates an account with
        that email, their details are filled in and they join {school} without a code.
      </p>
      <div className="mt-4">
        <SheetUpload
          label="Upload your list"
          template="/teacher-list-template.xlsx"
          onRead={(found) => {
            setRows(found);
            setNote("");
          }}
        />
      </div>

      {rows.length ? (
        <div className="mt-6">
          <h4 className="text-lg font-bold">
            {good.length} of {rows.length} are ready
          </h4>
          <ul className="mt-2 max-h-96 divide-y overflow-y-auto rounded-xl border-2 bg-background px-4">
            {checked.map(({ row, problem }) => (
              <li key={row.row} className="py-3">
                <p className="break-words font-semibold">{row.name || `Row ${row.row}`}</p>
                <p className="break-words text-muted-foreground">
                  {[row.email, row.subjects.join(", ")].filter(Boolean).join(". ")}
                </p>
                {problem ? (
                  <p className="font-semibold text-destructive">
                    Row {row.row}: {problem}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
          {good.length < rows.length ? (
            <p className="mt-3">
              Correct the others in your file and upload it again, or add only the ones that are
              ready.
            </p>
          ) : null}
          {fresh.length > left ? (
            <p className="mt-3 font-semibold">
              {school} has room for {Math.max(0, left)} more.{" "}
              {admin ? "Raise the limit first." : "Contact us to add more teachers."}
            </p>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              className={buttonClass("cta", "disabled:opacity-60")}
              disabled={busy || good.length === 0 || fresh.length > left}
              onClick={() => void add()}
            >
              {busy
                ? "Adding…"
                : `Add ${good.length} ${good.length === 1 ? "teacher" : "teachers"}`}
            </button>
            <button type="button" className={buttonClass("outline")} onClick={() => setRows([])}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}
      <FormError>{error}</FormError>
      <p role="status" className="mt-4 font-semibold empty:hidden">
        {note}
      </p>

      {waiting.length ? (
        <div className="mt-6">
          <h4 className="text-lg font-bold">Not joined yet ({waiting.length})</h4>
          <p className="mt-1">We do not email them. Send them this message yourself:</p>
          <p className="mt-3 whitespace-pre-line break-words rounded-xl border-2 bg-background px-4 py-3">
            {message}
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="button"
              className={buttonClass("outline", "bg-background")}
              onClick={() => copy(message, "The message is copied.")}
            >
              Copy the message
            </button>
            <button
              type="button"
              className={buttonClass("outline", "bg-background")}
              onClick={() =>
                copy(
                  waiting.map(({ email }) => email).join(", "),
                  "The email addresses are copied.",
                )
              }
            >
              Copy their emails
            </button>
          </div>
          <ul className="mt-4 divide-y border-y">
            {waiting.map((invite) => (
              <li
                key={invite.email}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0 flex-1 basis-56">
                  <p className="break-words font-semibold">{invite.full_name}</p>
                  <p className="break-words text-muted-foreground">
                    {invite.email}. {invite.subjects.join(", ")}
                  </p>
                </div>
                <Confirm
                  label="Take off the list"
                  title={`Take ${invite.full_name} off the list?`}
                  text="They will not be able to join with this email. You can add them again."
                  yes="Take off the list"
                  onYes={() =>
                    void run(() =>
                      admin
                        ? teacherList.removeFrom(admin.id, invite.email)
                        : teacherList.remove(invite.email),
                    )
                  }
                />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
