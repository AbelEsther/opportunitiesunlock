import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Field, FormError, SelectField } from "@/components/account/fields";
import { ExtraTimeChoice } from "@/components/live/ExtraTime";
import { Invites } from "@/components/live/Invites";
import { ListState, Tick } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { friendly } from "@/lib/account/details";
import { isHost, useLive, useLiveLists } from "@/lib/live/api";
import { fromBox, toBox } from "@/lib/live/time";
import type { Audience, People } from "@/lib/live/types";
import {
  callGame,
  GAMES_KEY,
  isMissing,
  minutesFor,
  pickQuestions,
  useRooms,
} from "@/lib/study/group-games";
import { findSubject, loadBank, subjects } from "@/lib/study/subjects";

import { RoomList } from "./RoomList";

const DAY = 86_400_000;

/** For mentors and administrators: a game that their students play against each other. */
export function SetUpGame() {
  const lists = useLiveLists();
  const host = lists.status === "ready" && isHost(lists.role);
  const people = useLive<People>("people", {}, { who: lists.who, enabled: host });
  const rooms = useRooms(host, lists.who);
  return (
    <section>
      <h2 className="text-3xl font-bold">Set up a game</h2>
      <p className="mb-8 mt-2 max-w-2xl text-lg">
        Students answer the same questions and compete for the top place. You see the results as
        they play.
      </p>
      {lists.status !== "ready" ? (
        <ListState lists={lists} what="Games" />
      ) : isMissing(rooms.error) ? (
        <p className="text-lg">Games with others have not been switched on yet.</p>
      ) : people.isError ? (
        <p className="text-lg">We could not load your students. Check your connection.</p>
      ) : !people.data ? (
        <Loading />
      ) : (
        <>
          <GameForm admin={lists.role === "admin"} people={people.data} />
          {rooms.data?.length ? (
            <div className="mt-14">
              <h3 className="mb-3 text-2xl font-bold">Games you have set up</h3>
              <RoomList rows={rooms.data} />
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

function GameForm({ admin, people }: { admin: boolean; people: People }) {
  const navigate = useNavigate();
  const queries = useQueryClient();
  const [subject, setSubject] = useState("");
  const [extra, setExtra] = useState(0);
  const [topics, setTopics] = useState<string[]>([]);
  const [audience, setAudience] = useState<Audience>(admin ? "all" : "mentees");
  const [students, setStudents] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const all = findSubject(subject)?.topics ?? [];

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const count = Number(form.get("count"));
      const questions = pickQuestions(
        await loadBank([subject]),
        subject,
        topics.length ? topics : all,
        count,
      );
      if (questions.length < 5) {
        setError("There are too few questions on these topics. Choose more topics.");
        return setBusy(false);
      }
      const code = await callGame<string>("create", {
        p: {
          title: String(form.get("title")),
          subject,
          topics,
          questions,
          minutes: minutesFor(questions.length) + extra,
          closes_at: fromBox(String(form.get("closes"))),
          audience,
          students,
        },
      });
      await queries.invalidateQueries({ queryKey: GAMES_KEY });
      return await navigate({ to: "/game-room/with/$code", params: { code } });
    } catch (problem) {
      setError(friendly(problem as Error));
      return setBusy(false);
    }
  };

  return (
    <form className="grid max-w-2xl gap-7" onSubmit={(event) => void submit(event)}>
      <Field name="title" label="Name of the game" required minLength={3} maxLength={80} />
      <SelectField
        label="Subject"
        required
        value={subject}
        onChange={(event) => {
          setSubject(event.target.value);
          setTopics([]);
        }}
      >
        <option value="">Choose a subject</option>
        {subjects.map(({ name }) => (
          <option key={name}>{name}</option>
        ))}
      </SelectField>
      {all.length ? (
        <fieldset>
          <legend className="font-semibold">Topics</legend>
          <p className="text-muted-foreground">Leave them all empty for the whole subject.</p>
          <div className="mt-3 grid max-h-72 gap-1 overflow-y-auto rounded-xl border-2 border-input px-4 py-3">
            {all.map((topic) => (
              <Tick
                key={topic}
                label={topic}
                checked={topics.includes(topic)}
                onChange={(event) =>
                  setTopics(
                    event.target.checked
                      ? [...topics, topic]
                      : topics.filter((other) => other !== topic),
                  )
                }
              />
            ))}
          </div>
        </fieldset>
      ) : null}
      <SelectField label="Questions" name="count" defaultValue="10">
        {[5, 10, 20, 30, 40].map((count) => (
          <option key={count} value={count}>
            {count} questions, {minutesFor(count)} minutes
          </option>
        ))}
      </SelectField>
      <ExtraTimeChoice label="Extra time for everyone" value={extra} onChange={setExtra} />
      <Field
        name="closes"
        label="Students can play until"
        hint="Nigerian time (WAT). Each student plays once, when it suits them."
        type="datetime-local"
        required
        defaultValue={toBox(Date.now() + 2 * DAY)}
      />
      <Invites
        admin={admin}
        people={people}
        subject={subject}
        audience={audience}
        students={students}
        onChange={(next, chosen) => {
          setAudience(next);
          setStudents(chosen);
        }}
      />
      <FormError>{error}</FormError>
      <button
        type="submit"
        disabled={busy}
        className={buttonClass("cta", "justify-self-start disabled:opacity-60")}
      >
        {busy ? "Setting up…" : "Create and invite"}
      </button>
      <p className="text-muted-foreground">
        Invited students see it under “Reminders and news” and in the Game room when they next open
        the site. We do not send emails or texts.
      </p>
    </form>
  );
}
