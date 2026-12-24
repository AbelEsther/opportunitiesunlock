import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { useAccessChange } from "@/components/admin/AdminOffers";
import { Confirm } from "@/components/live/Confirm";
import { buttonClass } from "@/components/site/buttons";
import { call } from "@/lib/study/sync";

import { friendly } from "@/lib/account/details";
import { savePerson } from "@/lib/account/person";
import { PersonFields, usePerson } from "./PersonFields";
import { Field, FormError } from "./fields";
import { MentorToo } from "./StartMentoring";
import { InviteEmail, useInviteEmail } from "./InviteEmail";

type Admins = {
  main: string;
  i_am_main: boolean;
  second: string | null;
  second_email: string | null;
  invited: string | null;
};

/** Each school or organisation has one or two admins. Hidden until docs/database/groups-and-chats.sql is applied. */
export function SchoolAdmins({ id }: { id: string }) {
  const { data } = useQuery({
    queryKey: ["account", "school", id, "admins"],
    retry: false,
    queryFn: () => call<Admins | null>("school_admin_team"),
  });
  const { busy, error, run } = useAccessChange();
  const sender = useInviteEmail();
  const [email, setEmail] = useState("");
  if (!data) return null;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!(await run("school_invite_admin", { p_email: email }))) return;
    setEmail("");
    void sender.send({ kind: "school", school: id });
  };
  return (
    <section aria-labelledby="admins" className="max-w-2xl">
      <h2 id="admins" className="text-3xl font-bold">
        Admins
      </h2>
      <p className="mt-2 text-lg">
        You can have up to two admins, and as many teachers as your account allows.
      </p>
      <ul className="mt-4 divide-y border-y text-lg">
        <li className="py-3">{data.main} (main admin)</li>
        {data.second ? (
          <li className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span className="min-w-0 break-words">
              {data.second}
              <span className="block break-all text-base text-muted-foreground">
                {data.second_email}
              </span>
            </span>
            {data.i_am_main ? (
              <Confirm
                label="Remove as admin"
                title={`Remove ${data.second} as an admin?`}
                text="They will not be able to open this account any more. If they are a mentor too, they stay a mentor."
                yes="Remove them"
                onYes={() => void run("school_remove_admin")}
              />
            ) : null}
          </li>
        ) : data.invited ? (
          <li className="grid gap-3 py-3">
            <span className="break-words">
              Invited: <strong className="break-all">{data.invited}</strong>
            </span>
            {data.i_am_main ? (
              <InviteEmail
                sender={sender}
                to={{ kind: "school", school: id }}
                email={data.invited}
              />
            ) : null}
            {data.i_am_main ? (
              <button
                type="button"
                disabled={busy}
                className={buttonClass("outline", "min-h-11 justify-self-start")}
                onClick={() => void run("school_remove_admin")}
              >
                Cancel the invitation
              </button>
            ) : null}
          </li>
        ) : null}
      </ul>
      <MentorToo />
      {data.i_am_main && !data.second && !data.invited ? (
        <form className="mt-5 grid max-w-md gap-4" onSubmit={(event) => void submit(event)}>
          <Field
            label="Invite a second admin by email"
            hint="They can do what you do, except pause or remove people. It can be one of your approved teachers, or an email with no account."
            type="email"
            autoComplete="off"
            required
            maxLength={255}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <button
            type="submit"
            disabled={busy}
            className={buttonClass("outline", "justify-self-start")}
          >
            Invite them
          </button>
        </form>
      ) : null}
      <FormError>{error}</FormError>
    </section>
  );
}

export const useSchoolInvite = (enabled: boolean) =>
  useQuery({
    queryKey: ["account", "school-admin-invite"],
    enabled,
    retry: false,
    queryFn: () => call<string | null>("my_school_admin_invite"),
  });

/** For someone with a new account whom a school has invited. */
export function SchoolInvite({ school }: { school: string }) {
  const { busy, error, run } = useAccessChange();
  const [name, setName] = useState("");
  const person = usePerson({ from: 18 });
  const [problem, setProblem] = useState("");
  const accept = async () => {
    const about = person.read();
    if (about.problem !== undefined) return setProblem(about.problem);
    setProblem("");
    try {
      await savePerson(about.person);
    } catch (caught) {
      return setProblem(friendly(caught as Error));
    }
    return void run("accept_school_admin_invite", { p_full_name: name });
  };
  return (
    <form
      className="mb-10 grid max-w-xl gap-5 text-lg"
      onSubmit={(event) => {
        event.preventDefault();
        void accept();
      }}
    >
      <h2 className="break-words text-2xl font-bold">{school} has invited you to be an admin</h2>
      <p>You will be able to see its teachers and students, and match them.</p>
      <Field
        label="Your full name"
        hint="Teachers and students in the group will see it."
        required
        minLength={2}
        maxLength={100}
        autoComplete="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <PersonFields {...person} />
      <FormError>{problem || error}</FormError>
      <button type="submit" disabled={busy} className={buttonClass("cta", "justify-self-start")}>
        {busy ? "Saving…" : "Accept"}
      </button>
    </form>
  );
}
