import { Link } from "@tanstack/react-router";
import { useState, type ComponentProps, type FormEvent, type ReactNode } from "react";

import { FormError } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { call, useAction, type LiveLists } from "@/lib/live/api";
import type { Audience } from "@/lib/live/types";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

export const textLink = "font-semibold text-primary underline underline-offset-4";

const areaClass =
  "mt-2 w-full rounded-xl border-2 border-input bg-background px-4 py-3 font-normal";

export function TextArea({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & ComponentProps<"textarea">) {
  return (
    <label className="block font-semibold">
      {label}
      {hint ? <span className="block font-normal text-muted-foreground">{hint}</span> : null}
      <textarea rows={3} className={areaClass} {...input} />
    </label>
  );
}

export function Tick({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & ComponentProps<"input">) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3">
      <input type="checkbox" className="mt-0.5 size-6 shrink-0 accent-primary" {...input} />
      <span className="min-w-0">
        <span className="font-semibold">{label}</span>
        {hint ? <span className="block text-muted-foreground">{hint}</span> : null}
      </span>
    </label>
  );
}

export function Tabs<T extends string>({
  label,
  tabs,
  chosen,
  onChoose,
}: {
  label: string;
  tabs: readonly (readonly [name: T, count: number])[];
  chosen: T;
  onChoose: (name: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {tabs.map(([name, count]) => (
        <button
          key={name}
          type="button"
          aria-pressed={chosen === name}
          onClick={() => onChoose(name)}
          className={cn(
            "min-h-11 rounded-full border-2 border-foreground px-4 font-semibold",
            chosen === name && "bg-foreground text-background",
          )}
        >
          {name} ({count})
        </button>
      ))}
    </div>
  );
}

export const audienceText = (
  item: { audience: Audience; subject: string; host_name: string; by_ou?: boolean },
  own = false,
) =>
  ({
    // Only we can invite everyone. For a school or organisation, it is everyone in the group.
    all: item.by_ou === false ? `All students at ${item.host_name}` : "All students",
    subject: `Students taking ${item.subject}`,
    mentees: own ? "All your linked students" : `Students linked with ${item.host_name}`,
    chosen: "Chosen students",
  })[item.audience];

/** The same, for use inside a sentence. Names keep their capital letters. */
export const forWhom = (...item: Parameters<typeof audienceText>) =>
  audienceText(...item).replace(/^./, (letter) => letter.toLowerCase());

/** What to show when there is no list yet: not switched on, no connection, or still loading. */
export function ListState({ lists, what }: { lists: LiveLists; what: string }) {
  if (lists.status === "loading") return <Loading />;
  if (lists.status === "off") {
    return (
      <div className="max-w-2xl rounded-2xl border-2 border-foreground px-5 py-5 text-lg">
        <p>
          <strong>{what} are not open yet.</strong> We are still setting them up. When they open,
          yours will appear here.
        </p>
      </div>
    );
  }
  return (
    <div role="alert">
      <p className="text-lg">We could not load this. Check your connection.</p>
      <button type="button" className={buttonClass("cta", "mt-6")} onClick={lists.retry}>
        Try again
      </button>
    </div>
  );
}

/** Tells people who cannot take part why, and what to do next. */
export function RoleNote({ role, what }: { role: LiveLists["role"]; what: string }) {
  if (role === "visitor") {
    return (
      <div className="max-w-2xl text-lg">
        <p>
          Log in to see your {what}. You need a free account, and only invited students can open
          them.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link to="/login" className={buttonClass("cta")}>
            {site.loginLabel}
          </Link>
          <Link to="/join" className={buttonClass("outline")}>
            {site.studentLabel}
          </Link>
        </div>
      </div>
    );
  }
  if (role === "review") {
    return (
      <p className="max-w-2xl rounded-2xl border-2 border-foreground px-5 py-4 text-lg">
        You can join {what} once an administrator has approved your account. Your dashboard shows
        the answer.
      </p>
    );
  }
  if (role === "waiting") {
    return (
      <p className="max-w-2xl rounded-2xl border-2 border-foreground px-5 py-4 text-lg">
        We still need your parent or guardian’s consent. You can join {what} once we have it.
      </p>
    );
  }
  return (
    <div className="max-w-2xl text-lg">
      <p>
        Your account cannot open {what} yet. Your account page shows what is missing or waiting.
      </p>
      <Link to="/account" className={buttonClass("cta", "mt-5")}>
        Go to your account
      </Link>
    </div>
  );
}

/** A concern goes to administrators only, because it may be about the host. */
export function ReportConcern({ about }: { about?: { class_id?: string; quiz_id?: string } }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const { run, busy, error } = useAction();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get("text"));
    if (await run(() => call("report", { p: { kind: "concern", text, ...about } }))) setSent(true);
  };
  if (sent) {
    return (
      <p role="status" className="max-w-2xl text-lg font-semibold">
        Thank you. Your report is saved, and administrators will see it when they log in. Any answer
        will be in Messages on your dashboard.
      </p>
    );
  }
  if (!open) {
    return (
      <button
        type="button"
        className={buttonClass("outline", "justify-self-start")}
        onClick={() => setOpen(true)}
      >
        Report a concern
      </button>
    );
  }
  return (
    <form className="grid max-w-2xl gap-4" onSubmit={(event) => void submit(event)}>
      <TextArea
        name="text"
        label="What happened?"
        hint="Only administrators see this. The mentor and other students do not."
        required
        minLength={5}
        maxLength={2000}
        autoFocus
      />
      <FormError>{error}</FormError>
      <div className="flex flex-wrap gap-3">
        <button type="submit" className={buttonClass("cta")} disabled={busy}>
          {busy ? "Sending…" : "Send to administrators"}
        </button>
        <button type="button" className={buttonClass("outline")} onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function Section({
  title,
  children,
  id,
}: {
  title: string;
  children: ReactNode;
  id: string;
}) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-3xl font-bold">
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}
