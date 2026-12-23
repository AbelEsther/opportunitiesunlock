import { useEffect, useRef, useState, type FormEvent } from "react";

import { Field, FormError } from "@/components/account/fields";
import { TextArea } from "@/components/live/parts";
import { Choice } from "@/components/study/Choice";
import { supabase } from "@/integrations/supabase/client";
import type { Enums } from "@/integrations/supabase/types";
import { friendly } from "@/lib/account/details";
import { useSessionUser } from "@/lib/account/session";
import { site } from "@/lib/site";

import { AddPictures, type Picture } from "./AddPictures";
import { buttonClass } from "./buttons";

const reasons: { type: Enums<"report_type">; title: string; hint: string }[] = [
  {
    type: "something_else",
    title: "A question",
    hint: "Ask us anything. This includes asking for a copy of your information, or asking us to correct or delete it.",
  },
  {
    type: "wrong_question",
    title: "Wrong question",
    hint: "Tell us the subject and copy the question, so that we can find it.",
  },
  {
    type: "technical_problem",
    title: "Technical problem",
    hint: "Tell us which page you were on, what happened, and the phone or computer you use.",
  },
];

/** A picture helps us find a wrong question or see a problem. Other messages are words only. */
const takesPictures = (type: Enums<"report_type">) =>
  type === "wrong_question" || type === "technical_problem";

/** In docs/database/report-pictures.sql, and not yet in the generated types. */
const database = supabase as unknown as {
  rpc: (
    name: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ error: { message: string; code?: string } | null }>;
};

/** Saves the message for administrators. It does not send an email, so it never says that it did. */
export function ContactForm() {
  const user = useSessionUser();
  const [type, setType] = useState(reasons[0]!.type);
  const [email, setEmail] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [pictures, setPictures] = useState<Picture[]>([]);
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState("");
  const thanks = useRef<HTMLDivElement>(null);
  const address = email ?? user?.email ?? "";
  const reason = reasons.find((item) => item.type === type);

  // The form is taller than the thank you, so without this phones are left looking past it.
  useEffect(() => {
    if (state === "sent") thanks.current?.scrollIntoView({ block: "center" });
  }, [state]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (message.trim().length < 10) return setError("Write a little more, at least 10 characters.");
    setState("busy");
    const sent = takesPictures(type) ? pictures.map(({ data }) => data) : [];
    const result = await database.rpc(
      sent.length ? "submit_report_with_pictures" : "submit_report",
      {
        p_type: type,
        p_message: message.trim(),
        ...(address.trim() ? { p_email: address.trim() } : {}),
        ...(sent.length ? { p_pictures: sent } : {}),
      },
    );
    setState(result.error ? "idle" : "sent");
    if (result.error) {
      return setError(
        result.error.code === "PGRST202"
          ? "Pictures cannot be sent yet. Remove them and send your message without them."
          : /report_pictures|INVALID_PICTURES/.test(result.error.message)
            ? "One of your pictures could not be sent. Remove it and try again."
            : /report_type|reports_/.test(result.error.message)
              ? "Check your message and email address, then try again."
              : friendly(result.error),
      );
    }
    setPictures([]);
    return setMessage("");
  };

  if (state === "sent") {
    return (
      <div ref={thanks} role="status" className="rounded-2xl bg-tint px-5 py-6 sm:px-8">
        <p className="font-display text-2xl font-bold">Thank you. We have your message.</p>
        <p className="mt-2">
          Our administrators will see it when they log in.
          {address.trim()
            ? " If it needs an answer, we will write to you by email."
            : " You did not leave an email address, so we cannot reply."}
        </p>
        <button
          type="button"
          className={buttonClass("outline", "mt-5 bg-background")}
          onClick={() => {
            setType(reasons[0]!.type);
            setState("idle");
          }}
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form className="grid gap-6" onSubmit={(event) => void submit(event)}>
      <fieldset>
        <legend className="font-semibold">What is it about?</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {reasons.map((item) => (
            <Choice
              key={item.type}
              type="radio"
              name="reason"
              checked={item.type === type}
              onChange={() => setType(item.type)}
            >
              {item.title}
            </Choice>
          ))}
        </div>
      </fieldset>
      <TextArea
        label="Your message"
        hint={reason?.hint ?? ""}
        rows={7}
        required
        maxLength={4000}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
      />
      {takesPictures(type) ? <AddPictures pictures={pictures} onChange={setPictures} /> : null}
      <Field
        label="Your email (optional)"
        hint="Add it if you would like a reply."
        type="email"
        autoComplete="email"
        maxLength={255}
        value={address}
        onChange={(event) => setEmail(event.target.value)}
      />
      <p className="text-muted-foreground">Never send us a password, a JAMB PIN or bank details.</p>
      <FormError>{error}</FormError>
      {error ? (
        <p>
          Your message is still here. You can also{" "}
          <a
            href={`mailto:${site.contactEmail}?subject=${encodeURIComponent(reason?.title ?? "")}&body=${encodeURIComponent(message)}`}
          >
            send it by email
          </a>
          .
        </p>
      ) : null}
      <button
        type="submit"
        disabled={state === "busy"}
        className={buttonClass("cta", "justify-self-start px-8 disabled:opacity-60")}
      >
        {state === "busy" ? "Sending…" : "Send"}
      </button>
    </form>
  );
}
