import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactNode } from "react";

import { useMentorCards } from "@/lib/account/mentor-application";
import { buttonClass } from "@/components/site/buttons";
import { links, useMyRequests, type MyRequest, type FoundMentor } from "@/lib/account/links";
import { useAccountAction } from "@/lib/account/school";

import { MentorCardView } from "./MentorCardView";
import { Field, FormError } from "./fields";

const linkClass = "min-h-11 font-semibold text-primary underline underline-offset-4";

/** One search box and what it found. It asks the database only when the student presses Search. */
function Search<T>({
  name,
  label,
  hint,
  nothing,
  find,
  children,
}: {
  name: string;
  label: string;
  hint: string;
  nothing: string;
  find: (text: string) => Promise<T[]>;
  children: (found: T[]) => ReactNode;
}) {
  const [text, setText] = useState("");
  const query = useQuery({
    queryKey: ["account", "find", name, text],
    enabled: text !== "",
    retry: 1,
    queryFn: () => find(text),
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setText(String(new FormData(event.currentTarget).get("search")).trim());
  };
  return (
    <div>
      <form className="flex max-w-xl flex-wrap items-end gap-3" onSubmit={submit}>
        <div className="min-w-0 flex-1 basis-60">
          <Field
            name="search"
            label={label}
            hint={hint}
            type="search"
            required
            minLength={3}
            maxLength={100}
            autoComplete="off"
          />
        </div>
        <button type="submit" className={buttonClass("cta", "min-h-12")}>
          Search
        </button>
      </form>
      <div className="mt-4" role="status">
        {text === "" ? null : query.isError ? (
          <p>We could not search. Check your connection, then try again.</p>
        ) : !query.data ? (
          <p>Searching…</p>
        ) : query.data.length ? (
          children(query.data)
        ) : (
          <p>{nothing}</p>
        )}
      </div>
    </div>
  );
}

/** What happened to the last thing the student asked for. */
function LastRequest({
  request,
  busy,
  onCancel,
}: {
  request: MyRequest | undefined;
  busy: boolean;
  onCancel: (id: string) => void;
}) {
  if (request?.status === "pending")
    return (
      <div className="mb-6 rounded-xl border-2 border-foreground bg-background px-4 py-3">
        <p className="break-words">
          You asked <strong>{request.name}</strong>.{" "}
          {request.stage === "check"
            ? "An administrator of your group checks it first. Then your mentor decides."
            : request.kind === "mentor" && request.stage
              ? "An administrator approved it. We are waiting for the mentor to say yes."
              : "We are waiting for them to say yes."}
        </p>
        <button
          type="button"
          className={linkClass}
          disabled={busy}
          onClick={() => onCancel(request.id)}
        >
          Take back my request
        </button>
      </div>
    );
  if (request?.status === "declined")
    return (
      <p className="mb-6 break-words">
        {request.stage === "refused"
          ? `An administrator did not approve your request for ${request.name}.`
          : `${request.name} could not accept your request.`}{" "}
        You can ask someone else.
        {request.note ? <span className="mt-1 block">Their reason: {request.note}</span> : null}
      </p>
    );
  return null;
}

const listClass = "divide-y border-y";
const rowClass = "flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4";

/** Finds a school by name. The school says yes before the student is linked. */
export function FindSchool({ id }: { id: string }) {
  const { requests, off } = useMyRequests(id);
  const { busy, error, run } = useAccountAction();
  if (off) return null;
  const request = requests.find(({ kind }) => kind === "school");
  return (
    <div>
      <LastRequest
        request={request}
        busy={busy}
        onCancel={(asked) => void run(() => links.cancel(asked))}
      />
      <Search
        name="school"
        label="Search for your school"
        hint="At least 3 letters of its name"
        nothing="We could not find this school. Check the spelling, or ask your school to set up an account."
        find={links.schools}
      >
        {(found) => (
          <ul className={listClass}>
            {found.map((school) => (
              <li key={school.id} className={rowClass}>
                <span className="min-w-0 break-words">
                  <strong className="block text-lg">{school.name}</strong>
                  {school.town}, {school.state}
                </span>
                <button
                  type="button"
                  className={buttonClass("outline", "min-h-11 bg-background")}
                  disabled={busy || (request?.status === "pending" && request.name === school.name)}
                  onClick={() => void run(() => links.askSchool(school.id))}
                >
                  Ask to join
                  <span className="sr-only"> {school.name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Search>
      <FormError>{error}</FormError>
    </div>
  );
}

function SchoolMentors({
  id,
  children,
}: {
  id: string;
  children: (found: Awaited<ReturnType<typeof links.mentors>>) => ReactNode;
}) {
  const query = useQuery({
    queryKey: ["account", "find", "school-mentors", id],
    queryFn: () => links.mentors({ p_school: id }),
  });
  if (query.isError) return <p>We could not load the mentors. Try again later.</p>;
  if (!query.data) return <p role="status">Loading mentors…</p>;
  return query.data.length ? children(query.data) : <p>No teacher has joined your group yet.</p>;
}

/** The mentors a search found. */
function MentorList({
  found,
  busy,
  asked,
  onAsk,
}: {
  found: FoundMentor[];
  busy: boolean;
  /** The name of the mentor they are waiting for. */
  asked: string | undefined;
  onAsk: (id: string) => void;
}) {
  const cards = useMentorCards(found.map(({ id }) => id));
  return (
    <ul className={listClass}>
      {found.map((mentor) => {
        return (
          <li key={mentor.id} className={rowClass}>
            <span className="min-w-0 flex-1 basis-56 break-words">
              <MentorCardView
                name={mentor.name}
                subjects={mentor.subjects}
                card={cards.data?.find((card) => card.id === mentor.id)}
              />
            </span>
            <button
              type="button"
              className={buttonClass("outline", "min-h-11 bg-background")}
              disabled={busy || asked === mentor.name}
              onClick={() => onAsk(mentor.id)}
            >
              Ask for this mentor
              <span className="sr-only">: {mentor.name}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Finds a mentor in the student’s own group: their school’s teachers, or ours. An administrator of the group checks the request, then the mentor decides. */
export function FindMentor({ id, schoolId }: { id: string; schoolId: string | null }) {
  const { requests, off } = useMyRequests(id);
  const { busy, error, run } = useAccountAction();
  if (off) return null;
  const request = requests.find(({ kind }) => kind === "mentor");
  const list = (found: FoundMentor[]) => (
    <MentorList
      found={found}
      busy={busy}
      asked={request?.status === "pending" ? request.name : undefined}
      onAsk={(mentor) => void run(() => links.askMentor(mentor))}
    />
  );
  return (
    <div className="mt-6">
      <LastRequest
        request={request}
        busy={busy}
        onCancel={(asked) => void run(() => links.cancel(asked))}
      />
      <h3 className="text-lg font-bold">Find a mentor</h3>
      <p className="mb-4 mt-1 max-w-2xl text-muted-foreground">
        If a mentor gave you their code, enter it here. An administrator of your group checks each
        request first, then the mentor decides.
      </p>
      <Search
        name="mentor"
        label="Mentor’s name or mentor code"
        hint="At least 3 letters of the name, or the whole code"
        nothing={
          schoolId
            ? "We could not find this mentor in your group. Check the spelling or the code."
            : "We could not find this mentor. Check the spelling or the code. To have a teacher from your school, join your school first, under My school."
        }
        find={(p_search) => links.mentors({ p_search })}
      >
        {list}
      </Search>
      {schoolId ? (
        <div className="mt-8">
          <h4 className="mb-2 font-bold">Teachers in your group</h4>
          <SchoolMentors id={schoolId}>{list}</SchoolMentors>
        </div>
      ) : null}
      <FormError>{error}</FormError>
    </div>
  );
}
