import { Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Field, FormError, SelectField } from "@/components/account/fields";
import { buttonClass } from "@/components/site/buttons";
import { call, isHost, isMissing, useAction, useLive, type LiveLists } from "@/lib/live/api";
import type { ClassRequest } from "@/lib/live/types";
import { call as ask } from "@/lib/study/sync";
import { findSubject, subjects } from "@/lib/study/subjects";

/** Mentors and schools ask through a function of their own, in docs/database/class-tracking.sql. */
const askFor = async (group: boolean, p_subject: string, p_topic: string) => {
  if (!group) return call("request_class", { p_subject, p_topic });
  try {
    await ask("request_class_for_group", { p_subject, p_topic });
  } catch (error) {
    throw isMissing(error) ? new Error("CLASS_REQUESTS_OFF") : error;
  }
};

/** The form to ask for a class. `all` lets it say when someone has asked already. */
export function RequestForm({
  all = [],
  group = false,
}: {
  all?: ClassRequest[];
  group?: boolean;
}) {
  const { run, busy, error } = useAction();
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [sent, setSent] = useState(false);
  const same = all.find(
    (item) =>
      item.subject === subject && item.topic.toLowerCase() === topic.trim().toLowerCase() && topic,
  );
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await run(() => askFor(group, subject, topic))) {
      setTopic("");
      setSent(true);
    }
  };
  return (
    <form className="grid content-start gap-4" onSubmit={(event) => void submit(event)}>
      <SelectField
        label="Subject"
        required
        value={subject}
        onChange={(event) => setSubject(event.target.value)}
      >
        <option value="">Choose a subject</option>
        {subjects.map(({ name }) => (
          <option key={name}>{name}</option>
        ))}
      </SelectField>
      <Field
        label="Topic"
        required
        minLength={2}
        maxLength={120}
        list="request-topics"
        value={topic}
        onChange={(event) => {
          setTopic(event.target.value);
          setSent(false);
        }}
      />
      <datalist id="request-topics">
        {findSubject(subject)?.topics.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      {same ? (
        <p>
          {same.voted
            ? "You have already asked for this topic."
            : `${same.votes} ${same.votes === 1 ? "student has" : "students have"} asked for this. We will add your vote.`}
        </p>
      ) : null}
      <FormError>{error}</FormError>
      {sent ? (
        <p role="status" className="font-semibold">
          Your request is in the list. {group ? "Administrators" : "Mentors and administrators"} can
          see it.
        </p>
      ) : null}
      <button
        type="submit"
        className={buttonClass("cta", "justify-self-start")}
        disabled={busy || same?.voted}
      >
        {same ? "Vote for this topic" : "Request a class"}
      </button>
    </form>
  );
}
/** Students and mentors ask for a topic. Students can vote for one. Hosts see the most wanted first. */
export function Requests({ lists }: { lists: LiveLists }) {
  const { role, who } = lists;
  const query = useLive<ClassRequest[]>("list_requests", {}, { who });
  const { run, busy, error } = useAction();
  const all = query.data ?? [];
  return (
    <div className="grid gap-10 lg:grid-cols-2">
      {role !== "admin" ? <RequestForm all={all} group={role === "mentor"} /> : null}
      <div>
        <h3 className="text-xl font-bold">Most requested topics</h3>
        {all.length ? (
          <ol className="mt-3 divide-y border-y">
            {all.slice(0, 15).map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3"
              >
                <div className="min-w-0 flex-1 basis-48">
                  <p className="break-words font-semibold">{item.topic}</p>
                  <p className="text-muted-foreground">
                    {item.subject}, {item.votes} {item.votes === 1 ? "student" : "students"}
                  </p>
                </div>
                {isHost(role) ? (
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to="/live-classes/host"
                      search={{ request: item.id, subject: item.subject, topic: item.topic }}
                      className={buttonClass("cta", "min-h-11 px-4")}
                    >
                      Schedule this class
                    </Link>
                    {role === "admin" ? (
                      <button
                        type="button"
                        className={buttonClass("outline", "min-h-11 px-4")}
                        aria-label={`Remove the request for ${item.topic}`}
                        disabled={busy}
                        onClick={() => void run(() => call("close_request", { p_id: item.id }))}
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                ) : (
                  <button
                    type="button"
                    className={buttonClass("outline", "min-h-11 px-4 disabled:opacity-60")}
                    aria-label={`${item.voted ? "Voted for" : "Vote for"} ${item.topic}`}
                    disabled={item.voted || busy}
                    onClick={() => void run(() => askFor(false, item.subject, item.topic))}
                  >
                    {item.voted ? "Voted" : "Vote"}
                  </button>
                )}
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-2">Nobody has asked for a topic yet.</p>
        )}
        {isHost(role) ? <FormError>{error}</FormError> : null}
      </div>
    </div>
  );
}
