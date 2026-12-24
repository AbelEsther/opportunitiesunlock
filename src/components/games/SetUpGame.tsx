import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useRef, useState, type FormEvent } from "react";

import { Field, FormError, SelectField } from "@/components/account/fields";
import { GameCard } from "@/components/games/play/Art";
import { Boards } from "@/components/games/play/Boards";
import { CompetitionList } from "@/components/games/play/Competition";
import { Invites } from "@/components/live/Invites";
import { ListState, Tick } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { PLAY, useCompetitions, useMistakeSubjects, usePlay } from "@/lib/games/data";
import { DUEL_MINUTES, DUEL_QUESTIONS } from "@/lib/games/rules";
import { READING_TOPIC, readingText } from "@/lib/jamb/reading-text";
import { site } from "@/lib/site";
import { createCompetition } from "@/lib/games/play.functions";
import { isHost, isMissing, useLive, useLiveLists } from "@/lib/live/api";
import { fromBox, toBox } from "@/lib/live/time";
import type { Audience, People } from "@/lib/live/types";
import { useRooms } from "@/lib/study/group-games";
import { ENGLISH, findSubject, subjects } from "@/lib/study/subjects";

import { RoomList } from "./RoomList";

const DAY = 86_400_000;

const kinds = {
  best: {
    face: "⚡",
    colour: "orange",
    name: "Beat Your Best",
    about: "60 seconds. Who can answer the most? A wrong answer takes away 4 points.",
  },
  duel: {
    face: "⚔️",
    colour: "violet",
    name: "JAMB Duel",
    about: `Everyone gets the same ${DUEL_QUESTIONS} questions, and the best score wins.`,
  },
  mistake: {
    face: "🔍",
    colour: "yellow",
    name: "Spot the Mistake",
    about: "Four lines, and one is wrong. Who finds the most mistakes?",
  },
  topic: {
    face: "🎯",
    colour: "teal",
    name: "Topic challenge",
    about: "You pick the topics, how many questions and how long they have.",
  },
  book: {
    face: "📖",
    colour: "orange",
    name: readingText.title,
    about: `Questions on the JAMB ${readingText.year} reading text. You pick how many, and how long they have.`,
  },
} as const;
type Kind = keyof typeof kinds;
/** Games that students play by themselves, so there is nothing to set up. */
const own = [
  {
    face: "🧠",
    colour: "blue",
    name: "Daily Brain Teaser",
    about: "One question for everyone, every day. It runs by itself.",
  },
  {
    face: "🥊",
    colour: "pink",
    name: "Rematch",
    about: "Each student faces the topics that beat them before.",
  },
  {
    face: "🏛️",
    colour: "teal",
    name: "Unlock the Campus",
    about: "Each student opens a campus for every subject, one topic challenge at a time.",
  },
] as const;

/** The Game room for mentors and administrators. They set up each game as a competition for their students. */
export function SetUpGame({ title = true }: { title?: boolean }) {
  const lists = useLiveLists();
  const { account } = lists;
  // The admins of a school or organisation set games up for the whole group, even if they mentor in it too.
  const school = account.status === "school" && !account.suspended ? account.school : null;
  const group = school?.status === "active" ? school : null;
  const host = lists.status === "ready" && (group !== null || (!school && isHost(lists.role)));
  const people = useLive<People>(
    group ? "group_people" : "people",
    {},
    { who: lists.who, enabled: host },
  );
  const rows = useCompetitions(host);
  const rooms = useRooms(host, lists.who);
  const mistakes = useMistakeSubjects(host).data ?? [];
  const [kind, setKind] = useState<Kind | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const mine = rows.data?.filter((row) => row.mine) ?? [];
  const choose = (next: Kind | null) => {
    setKind(next);
    window.requestAnimationFrame(() => top.current?.scrollIntoView({ block: "start" }));
  };
  return (
    <section>
      <div ref={top} className="scroll-mt-6">
        {title ? <h2 className="text-3xl font-bold">{site.gamesLabel}</h2> : null}
        <p className="mb-8 mt-2 max-w-2xl text-lg">
          Set up any of these games as a competition for your students. They play under nicknames,
          and only you{group ? ", your other admin" : ""} and our administrators see the real names.
        </p>
      </div>
      {lists.status !== "ready" ? (
        <ListState lists={lists} what="Games" />
      ) : school && !group ? (
        <p className="text-lg">You can set up games once your account is active.</p>
      ) : isMissing(rows.error) || isMissing(people.error) ? (
        <p className="text-lg">Competitions will open soon.</p>
      ) : people.isError ? (
        <p className="text-lg">We could not load your students. Check your connection.</p>
      ) : !people.data ? (
        <Loading />
      ) : kind ? (
        <div>
          <div
            data-colour={kinds[kind].colour}
            className="game-card mb-8 max-w-2xl rounded-3xl p-6"
          >
            <h3 className="text-3xl font-extrabold">
              <span aria-hidden="true">{kinds[kind].face} </span>
              {kinds[kind].name} competition
            </h3>
            <p className="mt-2 text-lg">{kinds[kind].about}</p>
            <button
              type="button"
              className={buttonClass("outline", "mt-4 bg-white/60")}
              onClick={() => choose(null)}
            >
              Choose another game
            </button>
          </div>
          <CompetitionForm
            key={kind}
            kind={kind}
            mistakes={mistakes}
            wide={lists.role === "admin" ? "team" : group ? "group" : null}
            people={people.data}
          />
        </div>
      ) : (
        <div className="grid gap-12">
          {mine.length ? (
            <div>
              <h3 className="mb-3 text-2xl font-bold">Your competitions</h3>
              <CompetitionList rows={mine} />
            </div>
          ) : null}
          <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {(Object.keys(kinds) as Kind[]).map((name, index) => (
              <GameCard key={name} index={index} {...kinds[name]}>
                {name === "mistake" && !mistakes.length ? (
                  <p className="font-semibold">Its questions are still being checked.</p>
                ) : (
                  <button
                    type="button"
                    className={buttonClass("cta", "bg-deep text-white hover:bg-deep/90")}
                    onClick={() => choose(name)}
                  >
                    Set up a competition
                    <span className="sr-only"> of {kinds[name].name}</span>
                  </button>
                )}
              </GameCard>
            ))}
            <GameCard
              index={Object.keys(kinds).length}
              face="🚩"
              colour="violet"
              name="Team Quest"
              about="Up to 5 students share one goal every week. See what each of yours has added."
            >
              <Link
                to="/game-room/team"
                className={buttonClass("cta", "bg-deep text-white hover:bg-deep/90")}
              >
                Set up a team<span className="sr-only"> for Team Quest</span>
              </Link>
            </GameCard>
            {own.map((game, index) => (
              <GameCard key={game.name} index={index + Object.keys(kinds).length} {...game}>
                <p className="font-semibold">Students play this one by themselves.</p>
              </GameCard>
            ))}
          </ul>
          <div>
            <h3 className="mb-4 text-2xl font-bold">🏆 Leaderboards</h3>
            <Boards />
          </div>
          {rooms.data?.length ? (
            <div>
              <h3 className="mb-3 text-2xl font-bold">Earlier games</h3>
              <RoomList rows={rooms.data} />
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}

function CompetitionForm({
  kind,
  mistakes,
  wide,
  people,
}: {
  kind: Kind;
  /** The subjects that have enough checked questions for Spot the Mistake. */
  mistakes: string[];
  /** Set for someone who can invite every student, or every student in their group. */
  wide: "team" | "group" | null;
  people: People;
}) {
  const navigate = useNavigate();
  const queries = useQueryClient();
  const [subject, setSubject] = useState<string>(kind === "book" ? ENGLISH : "");
  const [topics, setTopics] = useState<string[]>(kind === "book" ? [READING_TOPIC] : []);
  /** Only these let whoever sets it up choose how many questions there are, and the time. */
  const sized = kind === "topic" || kind === "book";
  const [audience, setAudience] = useState<Audience>(wide ? "all" : "mentees");
  const [students, setStudents] = useState<string[]>([]);
  const { run, busy, error } = usePlay();
  const all = kind === "topic" ? (findSubject(subject)?.topics ?? []) : [];
  const names = kind === "mistake" ? mistakes : subjects.map(({ name }) => name);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const get = (name: string) => String(form.get(name));
    const made = await run(() =>
      createCompetition({
        data: {
          title: get("title"),
          style: kind === "best" || kind === "mistake" ? kind : "quiz",
          subject,
          topics,
          count: sized ? Number(get("count")) : DUEL_QUESTIONS,
          minutes: sized ? Number(get("minutes")) : DUEL_MINUTES,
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
      {kind === "book" ? null : (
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
          {names.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </SelectField>
      )}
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
        {sized ? (
          <>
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
          </>
        ) : null}
        <Field
          name="opens"
          label="When it opens"
          hint="Nigerian time (WAT)"
          type="datetime-local"
          required
          defaultValue={toBox(Date.now())}
        />
        <Field
          name="closes"
          label="When it closes"
          hint="Each student plays once, when it suits them"
          type="datetime-local"
          required
          defaultValue={toBox(Date.now() + 2 * DAY)}
        />
      </div>
      <Invites
        admin={wide !== null}
        everyone={wide === "group" ? "All students in your group" : "All students"}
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
        We choose the questions, so nobody sees them first. Invited students see the competition in
        the Game room when they next open the site. We do not send emails or texts.
      </p>
    </form>
  );
}
