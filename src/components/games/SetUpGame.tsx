import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Field, FormError, SelectField } from "@/components/account/fields";
import { CompetitionList } from "@/components/games/play/Competition";
import { Invites } from "@/components/live/Invites";
import { ListState, Tick } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { PLAY, useCompetitions, usePlay } from "@/lib/games/data";
import { createCompetition } from "@/lib/games/play.functions";
import { isHost, isMissing, useLive, useLiveLists } from "@/lib/live/api";
import { fromBox, toBox } from "@/lib/live/time";
import type { Audience, People } from "@/lib/live/types";
import { useRooms } from "@/lib/study/group-games";
import { findSubject, subjects } from "@/lib/study/subjects";

import { RoomList } from "./RoomList";

const DAY = 86_400_000;

/** For mentors and administrators: a competition for their students, with its own leaderboard. */
export function SetUpGame() {
  const lists = useLiveLists();
  const host = lists.status === "ready" && isHost(lists.role);
  const people = useLive<People>("people", {}, { who: lists.who, enabled: host });
  const rows = useCompetitions(host);
  const rooms = useRooms(host, lists.who);
  const mine = rows.data?.filter((row) => row.mine) ?? [];
  return (
    <section>
      <h2 className="text-3xl font-bold">Set up a competition</h2>
      <p className="mb-8 mt-2 max-w-2xl text-lg">
        Your students answer the same questions, and compete for the top place. They play under
        nicknames. Only you and our administrators see the real names.
      </p>
      {lists.status !== "ready" ? (
        <ListState lists={lists} what="Games" />
      ) : isMissing(rows.error) ? (
        <p className="text-lg">Competitions will open soon.</p>
      ) : people.isError ? (
        <p className="text-lg">We could not load your students. Check your connection.</p>
      ) : !people.data ? (
        <Loading />
      ) : (
        <>
          <CompetitionForm admin={lists.role === "admin"} people={people.data} />
          {mine.length ? (
            <div className="mt-14">
              <h3 className="mb-3 text-2xl font-bold">Your competitions</h3>
              <CompetitionList rows={mine} />
            </div>
          ) : null}
          {rooms.data?.length ? (
            <div className="mt-14">
              <h3 className="mb-3 text-2xl font-bold">Earlier games</h3>
              <RoomList rows={rooms.data} />
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

function CompetitionForm({ admin, people }: { admin: boolean; people: People }) {
  const navigate = useNavigate();
  const queries = useQueryClient();
  const [subject, setSubject] = useState("");
  const [topics, setTopics] = useState<string[]>([]);
  const [audience, setAudience] = useState<Audience>(admin ? "all" : "mentees");
  const [students, setStudents] = useState<string[]>([]);
  const { run, busy, error } = usePlay();
  const all = findSubject(subject)?.topics ?? [];

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const get = (name: string) => String(form.get(name));
    const made = await run(() =>
      createCompetition({
        data: {
          title: get("title"),
          subject,
          topics,
          count: Number(get("count")),
          minutes: Number(get("minutes")),
          opens_at: fromBox(get("opens")),
          closes_at: fromBox(get("closes")),
          audience,
          students,
        },
      }),
    );
    if (!made) return;
    await queries.invalidateQueries({ queryKey: PLAY });
    await navigate({ to: "/game-room/competition/$id", params: { id: made.value } });
  };

  return (
    <form className="grid max-w-2xl gap-7" onSubmit={(event) => void submit(event)}>
      <Field name="title" label="Name of the competition" required minLength={3} maxLength={80} />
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
      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField label="Questions" name="count" defaultValue="10">
          {[5, 10, 15, 20].map((count) => (
            <option key={count} value={count}>
              {count} questions
            </option>
          ))}
        </SelectField>
        <Field
          name="minutes"
          type="number"
          label="Minutes for each student"
          required
          min={2}
          max={60}
          defaultValue={10}
        />
        <Field
          name="opens"
          label="Opens"
          hint="Nigerian time (WAT)"
          type="datetime-local"
          required
          defaultValue={toBox(Date.now())}
        />
        <Field
          name="closes"
          label="Closes"
          hint="Each student plays once, when it suits them"
          type="datetime-local"
          required
          defaultValue={toBox(Date.now() + 2 * DAY)}
        />
      </div>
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
        We choose the questions, from the topics you pick. Invited students see the competition in
        the Game room when they next open the site. We do not send emails or texts.
      </p>
    </form>
  );
}
