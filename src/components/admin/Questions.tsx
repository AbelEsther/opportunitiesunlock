import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { Field, FormError, SelectField } from "@/components/account/fields";
import { TextArea, Tick } from "@/components/live/parts";
import {
  Flag,
  Mailbox,
  PaneBody,
  PaneHead,
  PlainHead,
  smallButton,
  useOpenMail,
  type MailItem,
} from "@/components/site/Mailbox";
import { Loading } from "@/components/study/StudyPage";
import type { ItemTab } from "@/lib/account/admin-sections";
import { friendly } from "@/lib/account/details";
import { change } from "@/lib/account/groups";
import { ITEMS, useItems, type PlayItem } from "@/lib/account/items";
import { gameNames } from "@/lib/games/data";
import { isMissing } from "@/lib/live/api";
import { wat } from "@/lib/live/time";
import { subjects } from "@/lib/study/subjects";
import { cn } from "@/lib/utils";

import { Ask } from "./Ask";
import { plural, Tabs } from "./board";
import { matches } from "./SearchBox";

const NEW = "new";
const MANY = "many";
const states = { pending: "To check", approved: "Approved", rejected: "Rejected" };

/** The Super Admin reads every question for the Daily Brain Teaser and Spot the Mistake before students can. */
export function Questions({ tab }: { tab: ItemTab }) {
  const query = useItems();
  const queries = useQueryClient();
  const [open, setOpen] = useOpenMail();
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<"" | PlayItem["kind"]>("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const all = query.data ?? [];
  const count = (name: ItemTab) =>
    name === "all" ? all.length : all.filter(({ status }) => status === name).length;
  const shown = all.filter(
    (row) =>
      (tab === "all" || row.status === tab) &&
      (!kind || row.kind === kind) &&
      matches(search, [String(row.number), row.subject, row.topic, row.prompt, ...row.options]),
  );
  const chosen = all.find(({ id }) => id === open);
  const teasers = all.filter((row) => row.kind === "teaser" && row.status === "approved").length;
  const act = async (name: string, args: Record<string, unknown>) => {
    setBusy(true);
    setError("");
    const result = await change(name, args);
    if (result.error) setError(friendly(result.error));
    await queries.invalidateQueries({ queryKey: ITEMS });
    setBusy(false);
    return result.error ? null : { value: result.value };
  };
  const show = (id: string | null) => {
    setEditing(false);
    setError("");
    setOpen(id);
  };
  const decide = async (item: PlayItem, status: PlayItem["status"]) => {
    // Straight on to the next one, so that a long list goes quickly.
    const at = shown.findIndex(({ id }) => id === item.id);
    const next = shown[at + 1] ?? shown[at - 1];
    const before = item.status;
    if ((await act("super_decide_item", { p_id: item.id, p_status: status })) === null) return;
    if (tab === "pending" && before === "pending") show(next?.id ?? null);
  };
  return (
    <section aria-labelledby="questions">
      <h2 id="questions" className="text-3xl font-bold">
        Questions to check
      </h2>
      <p className="mb-5 mt-2 max-w-3xl">
        Questions for the Daily Brain Teaser and Spot the Mistake. Students see only the ones you
        approve. Only you, as the Super Admin, can open this page.
      </p>
      {query.isError ? (
        <p className="text-lg">
          {isMissing(query.error)
            ? "This is not switched on yet. Ask Lovable to apply docs/database/question-checks.sql."
            : /SUPER_ADMIN_ONLY/.test((query.error as Error).message)
              ? "Only the Super Admin can check questions."
              : "We could not load the questions. Check your connection."}
        </p>
      ) : !query.data ? (
        <Loading />
      ) : (
        <>
          <div className="mb-4">
            <Tabs
              section="questions"
              tab={tab}
              tabs={[
                ["pending", `To check (${count("pending")})`],
                ["approved", `Approved (${count("approved")})`],
                ["rejected", `Rejected (${count("rejected")})`],
                ["all", `All (${count("all")})`],
              ]}
            />
          </div>
          <p className="mb-5 max-w-3xl" role="status">
            {teasers < 15
              ? `You have ${plural(teasers, "approved teaser")}. Each one rests for 14 days after it is used, so approve at least 15 to have one every day.`
              : `You have ${teasers} approved teasers, enough for one every day.`}{" "}
            Spot the Mistake opens in a subject once it has 5 approved.
          </p>
          <Mailbox
            label="Questions"
            items={shown.map((row): MailItem => ({
              id: row.id,
              name: `${row.number}. ${row.subject}`,
              about: gameNames[row.kind],
              preview: row.prompt,
              at: row.updated_at,
              ...(row.today
                ? { flag: { text: "Today", tone: "alert" as const } }
                : tab === "all"
                  ? { flag: { text: states[row.status], tone: "plain" as const } }
                  : {}),
            }))}
            open={open}
            onOpen={show}
            search={{ label: "Search questions", value: search, onChange: setSearch }}
            empty={tab === "pending" ? "You have checked them all." : "None here."}
            placeholder="Choose a question to check it."
            actions={
              <>
                <button type="button" className={smallButton("cta")} onClick={() => show(MANY)}>
                  Approve several
                </button>
                <button type="button" className={smallButton()} onClick={() => show(NEW)}>
                  Write a question
                </button>
              </>
            }
            filters={
              <select
                aria-label="Game"
                className="min-h-11 w-full rounded-full border bg-background px-4"
                value={kind}
                onChange={(event) => setKind(event.target.value as typeof kind)}
              >
                <option value="">Both games</option>
                <option value="teaser">{gameNames.teaser}</option>
                <option value="mistake">{gameNames.mistake}</option>
              </select>
            }
          >
            {open === MANY ? (
              <Many
                items={shown.filter(({ status }) => status !== "approved")}
                onBack={() => show(null)}
                onDone={() => queries.invalidateQueries({ queryKey: ITEMS })}
              />
            ) : open === NEW || (chosen && editing) ? (
              <Write
                key={open}
                item={open === NEW ? null : (chosen ?? null)}
                busy={busy}
                error={error}
                onBack={() => (open === NEW ? show(null) : setEditing(false))}
                onSave={(p) =>
                  void act("super_save_item", {
                    p_id: open === NEW ? null : (chosen?.id ?? null),
                    p,
                  }).then((saved) => {
                    if (typeof saved?.value === "string") show(saved.value);
                  })
                }
              />
            ) : chosen ? (
              <>
                <PaneHead
                  name={`${chosen.number}. ${chosen.subject}`}
                  about={`${gameNames[chosen.kind]}. ${chosen.topic}`}
                  onBack={() => show(null)}
                  actions={
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        className={smallButton()}
                        onClick={() => {
                          setError("");
                          setEditing(true);
                        }}
                      >
                        Edit
                      </button>
                      {chosen.status === "rejected" ? null : (
                        <button
                          type="button"
                          disabled={busy}
                          className={smallButton()}
                          onClick={() => void decide(chosen, "rejected")}
                        >
                          Reject
                        </button>
                      )}
                      {chosen.status === "approved" ? (
                        <button
                          type="button"
                          disabled={busy}
                          className={smallButton()}
                          onClick={() => void decide(chosen, "pending")}
                        >
                          Move to pending
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          className={smallButton("cta")}
                          onClick={() => void decide(chosen, "approved")}
                        >
                          Approve
                        </button>
                      )}
                    </>
                  }
                />
                <PaneBody key={chosen.id} label="Question">
                  <FormError>{error}</FormError>
                  <Preview item={chosen} />
                  <p className="flex flex-wrap items-center gap-2 text-muted-foreground">
                    <Flag text={states[chosen.status]} tone="plain" />
                    {chosen.decided_at
                      ? `${wat(chosen.decided_at)} by ${chosen.decided_email ?? "an administrator"}.`
                      : null}
                    {chosen.today
                      ? "Students are answering it today."
                      : chosen.last_day
                        ? `Last used on ${chosen.last_day}.`
                        : null}
                  </p>
                </PaneBody>
              </>
            ) : null}
          </Mailbox>
        </>
      )}
    </section>
  );
}

/** Every question in the list, in full, with a tick box. The list follows the search and the game chosen. */
function Many({
  items,
  onBack,
  onDone,
}: {
  items: PlayItem[];
  onBack: () => void;
  onDone: () => Promise<unknown>;
}) {
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [working, setWorking] = useState<{ done: number; of: number } | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  // Only what is on the screen, in case the search has changed since a box was ticked.
  const picked = items.filter(({ id }) => ticked.has(id));
  const all = items.length > 0 && picked.length === items.length;
  const save = async (status: "approved" | "rejected") => {
    setNote("");
    setError("");
    const queue = picked.map(({ id }) => id);
    const of = queue.length;
    let done = 0;
    let problem = "";
    setWorking({ done, of });
    // A few at a time. Each one is saved and recorded by itself, so a lost connection loses nothing.
    const worker = async () => {
      for (let id = queue.shift(); id && !problem; id = queue.shift()) {
        const result = await change("super_decide_item", { p_id: id, p_status: status });
        if (result.error) problem = friendly(result.error);
        else setWorking({ done: (done += 1), of });
      }
    };
    await Promise.all(Array.from({ length: 5 }, worker));
    await onDone();
    setWorking(null);
    setTicked(new Set());
    setNote(
      `${plural(done, "question")} ${status}.${problem ? ` ${of - done} not saved yet.` : ""}`,
    );
    setError(problem);
  };
  const busy = working !== null;
  return (
    <>
      <PlainHead title="Approve several" onBack={onBack} />
      <PaneBody label="Questions to approve">
        <FormError>{error}</FormError>
        <p role="status" className="font-semibold empty:hidden">
          {working ? `Saving ${working.done} of ${working.of}…` : note}
        </p>
        {items.length ? (
          <>
            <p>
              Read each one, then tick the ones that are right. To do one subject at a time, search
              for it in the list first.
            </p>
            <Tick
              label={`Tick all ${items.length}`}
              checked={all}
              disabled={busy}
              onChange={() => setTicked(new Set(all ? [] : items.map(({ id }) => id)))}
            />
            <ul className="grid gap-4">
              {items.map((item) => (
                <li key={item.id} className="grid gap-2">
                  <Tick
                    label={`${item.number}. ${item.subject}`}
                    hint={`${gameNames[item.kind]}. ${item.topic}${item.status === "rejected" ? ". Rejected before" : ""}`}
                    checked={ticked.has(item.id)}
                    disabled={busy}
                    onChange={(event) => {
                      const next = new Set(ticked);
                      if (event.target.checked) next.add(item.id);
                      else next.delete(item.id);
                      setTicked(next);
                    }}
                  />
                  <Preview item={item} />
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p>There is nothing here to approve.</p>
        )}
      </PaneBody>
      {items.length ? (
        <div className="flex shrink-0 flex-wrap items-center gap-3 border-t p-3 @3xl:px-5">
          <Ask
            cta
            label={`Approve ${picked.length}`}
            title={`Approve ${plural(picked.length, "question")}?`}
            busy={busy || !picked.length}
            onYes={() => void save("approved")}
          >
            Students can be given them straight away. You can move any of them back to pending
            later.
          </Ask>
          <Ask
            label={`Reject ${picked.length}`}
            title={`Reject ${plural(picked.length, "question")}?`}
            busy={busy || !picked.length}
            onYes={() => void save("rejected")}
          >
            Students will not see them. You can still approve them later.
          </Ask>
        </div>
      ) : null}
    </>
  );
}

/** As a student sees it, with the answer marked. */
function Preview({ item }: { item: PlayItem }) {
  return (
    <div className="rounded-2xl border bg-background p-4 @3xl:p-5">
      <p className="break-words text-xl font-bold">{item.prompt}</p>
      <ol className="mt-4 grid gap-2">
        {item.options.map((option, place) => (
          <li
            key={place}
            className={cn(
              "flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border-2 px-4 py-2.5",
              place === item.answer ? "border-foreground bg-tint font-semibold" : "border-border",
            )}
          >
            <span className="font-bold">
              {item.kind === "mistake" ? place + 1 : ["A", "B", "C", "D"][place]}
            </span>
            <span className="min-w-0 flex-1 break-words">{option}</span>
            {place === item.answer ? (
              <Flag text={item.kind === "mistake" ? "The mistake" : "Right answer"} tone="plain" />
            ) : null}
          </li>
        ))}
      </ol>
      <h4 className="mt-5 font-bold">What students read afterwards</h4>
      <p className="mt-1 break-words">{item.why}</p>
    </div>
  );
}

function Write({
  item,
  busy,
  error,
  onBack,
  onSave,
}: {
  item: PlayItem | null;
  busy: boolean;
  error: string;
  onBack: () => void;
  onSave: (p: Record<string, unknown>) => void;
}) {
  const [kind, setKind] = useState<PlayItem["kind"]>(item?.kind ?? "teaser");
  const [subject, setSubject] = useState(item?.subject ?? subjects[0]!.name);
  const topics = subjects.find(({ name }) => name === subject)?.topics ?? [];
  const mistake = kind === "mistake";
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onSave({
      kind,
      subject,
      topic: form.get("topic"),
      prompt: form.get("prompt"),
      options: form.getAll("option"),
      answer: form.get("answer"),
      why: form.get("why"),
    });
  };
  return (
    <>
      <PlainHead
        title={item ? `Edit question ${item.number}` : "Write a question"}
        onBack={onBack}
      />
      <PaneBody label="Write a question">
        <form className="grid max-w-2xl gap-5" onSubmit={submit}>
          {item ? null : (
            <SelectField
              label="Which game?"
              value={kind}
              onChange={(event) => setKind(event.target.value as PlayItem["kind"])}
            >
              <option value="teaser">{gameNames.teaser}</option>
              <option value="mistake">{gameNames.mistake}</option>
            </SelectField>
          )}
          <div className="grid gap-5 @4xl:grid-cols-2">
            <SelectField
              label="Subject"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
            >
              {subjects.map(({ name }) => (
                <option key={name}>{name}</option>
              ))}
            </SelectField>
            <SelectField
              key={subject}
              label="Topic"
              name="topic"
              defaultValue={item?.subject === subject ? item.topic : topics[0]}
            >
              {topics.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </SelectField>
          </div>
          <TextArea
            label={mistake ? "The problem, or what the notes are about" : "Question"}
            name="prompt"
            required
            minLength={5}
            maxLength={400}
            defaultValue={item?.prompt}
          />
          <fieldset className="grid gap-3">
            <legend className="mb-2 font-semibold">
              {mistake
                ? "Four lines. Choose the one that is wrong."
                : "Four answers. Choose the right one."}
            </legend>
            {[0, 1, 2, 3].map((place) => (
              <div key={place} className="flex items-end gap-3">
                <input
                  type="radio"
                  name="answer"
                  value={place}
                  required
                  aria-label={`${mistake ? "Line" : "Answer"} ${place + 1} is ${mistake ? "wrong" : "right"}`}
                  className="mb-3 size-6 shrink-0 accent-primary"
                  defaultChecked={item?.answer === place}
                />
                <div className="min-w-0 flex-1">
                  <Field
                    label={`${mistake ? "Line" : "Answer"} ${place + 1}`}
                    name="option"
                    required
                    maxLength={200}
                    autoComplete="off"
                    defaultValue={item?.options[place]}
                  />
                </div>
              </div>
            ))}
          </fieldset>
          <TextArea
            label={mistake ? "Why it is wrong, and the correct line" : "Why this is the answer"}
            name="why"
            required
            minLength={5}
            maxLength={400}
            defaultValue={item?.why}
          />
          <FormError>{error}</FormError>
          <button
            type="submit"
            disabled={busy}
            className={smallButton("cta", "justify-self-start px-6 disabled:opacity-60")}
          >
            {busy ? "Saving…" : "Save"}
          </button>
          <p className="text-muted-foreground">It stays under “To check” until you approve it.</p>
        </form>
      </PaneBody>
    </>
  );
}
