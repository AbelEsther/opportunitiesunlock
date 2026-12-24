import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type ChangeEvent } from "react";

import { SelectField } from "@/components/account/fields";
import { Avatar, GameCard, Stage } from "@/components/games/play/Art";
import { Boards } from "@/components/games/play/Boards";
import { CompetitionList } from "@/components/games/play/Competition";
import { Nickname } from "@/components/games/play/Nickname";
import { PlayWithOthers } from "@/components/games/PlayWithOthers";
import { buttonClass } from "@/components/site/buttons";
import { Stars } from "@/components/study/Stars";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { SetUpGame } from "@/components/games/SetUpGame";
import { useAccount } from "@/lib/account/use-account";
import { useSessionUser } from "@/lib/account/session";
import { useCompetitions, useMe, useMyTeam } from "@/lib/games/data";
import { DUEL_QUESTIONS } from "@/lib/games/rules";
import { READING_TOPIC, readingText } from "@/lib/jamb/reading-text";
import { isMissing } from "@/lib/live/api";
import { site } from "@/lib/site";
import { bestGame, toughTopics, type Game } from "@/lib/study/games";
import { removeSession, useStudy, type StudyState } from "@/lib/study/store";
import { ENGLISH, findBySlug, findSubject, subjects } from "@/lib/study/subjects";

const title = `${site.gamesLabel} | ${site.name}`;
const description =
  "JAMB question games: beat your best, duel other students and climb the leaderboards.";

export const Route = createFileRoute("/game-room/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GameRoom,
});

const about = {
  best: "60 seconds. Answer as many as you can, and beat your own best score.",
  duel: `You and another student get the same ${DUEL_QUESTIONS} questions. The best score wins.`,
  teaser: "One question for everyone, every day. Can you answer today’s?",
  mistake: "Four lines, and one is wrong. Find the mistake and put it right.",
  campus: "Walk through your own campus. Pass topic challenges to unlock one place after another.",
  quest: "Team up with 2 to 5 students, and reach one goal together every week.",
  topic: "Pick one topic and go for three stars.",
  rematch: "Face the topics that beat you before, and win this time.",
  book: `Ten questions on the JAMB ${readingText.year} reading text. How well do you know the story?`,
  friends: "Start a game, send the code, and see who comes top.",
  competitions: "Your mentor or school sets it up, with a closing time. Everyone gets one try.",
};

function GameRoom() {
  const study = useStudy();
  const user = useSessionUser();
  const account = useAccount();
  // Mentors and administrators set games up for students, and do not play.
  const staff =
    account.status === "mentor" ||
    ("admin" in account && account.admin) ||
    account.status === "school";
  return (
    <StudyPage
      title={site.gamesLabel}
      intro={
        staff
          ? "Set up games for your students, and see how they do."
          : "Play, learn from every mistake, and climb the board."
      }
    >
      {user === undefined ? (
        <Loading />
      ) : user === null ? (
        <Visitor />
      ) : (
        <>
          {account.status === "loading" ? (
            <Loading />
          ) : staff ? (
            <SetUpGame title={false} />
          ) : study ? (
            <Games study={study} />
          ) : (
            <Loading />
          )}
        </>
      )}
    </StudyPage>
  );
}

const Grid = ({ children }: { children: React.ReactNode }) => (
  <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{children}</ul>
);

/** What a visitor sees: every game, and how to join in. */
function Visitor() {
  return (
    <div className="grid gap-10">
      <Stage faces={["🎮", "🏆", "⚔️", "⚡", "📚"]}>
        <h2 className="max-w-xl text-4xl font-extrabold sm:text-5xl">
          Get ready for JAMB by playing
        </h2>
        <p className="mt-4 max-w-xl text-lg">
          Every game uses JAMB questions, and shows you the right answers afterwards. You need an
          account to play. A student account is free.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/login" className={buttonClass("cta")}>
            {site.loginLabel}
          </Link>
          <Link to="/join" className={buttonClass("light")}>
            {site.joinLabel}
          </Link>
        </div>
      </Stage>
      <Grid>
        <GameCard index={0} colour="orange" face="⚡" name="Beat Your Best" about={about.best} />
        <GameCard index={1} colour="violet" face="⚔️" name="JAMB Duel" about={about.duel} />
        <GameCard index={2} colour="blue" face="🧠" name="Daily Brain Teaser" about={about.teaser}>
          <Link
            to="/game-room/teaser"
            className={buttonClass("cta", "bg-deep text-white hover:bg-deep/90")}
          >
            See today’s question
          </Link>
        </GameCard>
        <GameCard index={3} colour="pink" face="🔍" name="Spot the Mistake" about={about.mistake} />
        <GameCard index={4} colour="teal" face="🏛️" name="Unlock the Campus" about={about.campus} />
        <GameCard index={5} colour="orange" face="🚩" name="Team Quest" about={about.quest} />
        <GameCard
          index={4}
          colour="yellow"
          face="🏅"
          name="Competitions"
          about={about.competitions}
        />
        <GameCard index={5} colour="teal" face="🎯" name="Topic challenge" about={about.topic} />
        <GameCard index={6} colour="orange" face="🥊" name="Rematch" about={about.rematch} />
        <GameCard
          index={7}
          colour="violet"
          face="👋"
          name="Play with friends"
          about={about.friends}
        />
        <GameCard index={8} colour="blue" face="📖" name={readingText.title} about={about.book} />
      </Grid>
    </div>
  );
}

function Player() {
  const me = useMe(true);
  const [editing, setEditing] = useState(false);
  if (!me.data) return null;
  const { profile, can_rank, week_xp, all_xp } = me.data;
  if (editing || (!profile && can_rank))
    return (
      <Nickname
        profile={profile}
        onDone={() => setEditing(false)}
        cancel={
          editing ? (
            <button
              type="button"
              className={buttonClass("ghost")}
              onClick={() => setEditing(false)}
            >
              Cancel
            </button>
          ) : null
        }
      />
    );
  if (!profile) return null;
  return (
    <Stage faces={["🎮", "🏆", "⚔️", "⚡"]}>
      <div className="flex flex-wrap items-center gap-5">
        <Avatar player={profile} className="game-float size-24 text-6xl" />
        <div className="min-w-0 flex-1 basis-56">
          <h2 className="break-words text-4xl font-extrabold">{profile.nickname}</h2>
          <p className="mt-2 text-lg">
            <strong>{week_xp.toLocaleString("en-GB")} XP</strong> this week,{" "}
            {all_xp.toLocaleString("en-GB")} in all
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/game-room/leaderboards" className={buttonClass("cta")}>
            🏆 Leaderboards
          </Link>
          <button type="button" className={buttonClass("light")} onClick={() => setEditing(true)}>
            Change my player
          </button>
        </div>
      </div>
    </Stage>
  );
}

function Games({ study }: { study: StudyState }) {
  const navigate = useNavigate();
  // The subject they played last, so that "Play another game" brings them back to it.
  const first =
    study.results.filter(({ kind }) => kind === "quick").at(-1)?.subjects[0] ??
    study.setup?.subjects[0] ??
    "";
  const [slug, setSlug] = useState(() => findSubject(first)?.slug ?? subjects[0]?.slug ?? "");
  const subject = findBySlug(slug);
  const [topic, setTopic] = useState("");
  const session = study.sessions["quick"];
  const best = subject ? bestGame(study, subject.name) : null;
  const tough = subject ? toughTopics(study, subject.name) : [];
  const me = useMe(true);
  const off = isMissing(me.error);
  const competitions = useCompetitions(!off).data;
  const team = useMyTeam(!off);

  const chooseSubject = (event: ChangeEvent<HTMLSelectElement>) => {
    setSlug(event.target.value);
    setTopic("");
  };
  const play = (game: Game) => {
    removeSession("quick");
    void navigate({
      to: "/game-room/play",
      search: {
        subject: slug,
        game,
        topics: game === "topic" ? [topic || (subject?.topics[0] ?? "")] : tough,
      },
    });
  };
  const playBook = () => {
    removeSession("quick");
    void navigate({
      to: "/game-room/play",
      search: { subject: findSubject(ENGLISH)?.slug, game: "topic", topics: [READING_TOPIC] },
    });
  };
  const button = buttonClass("cta", "bg-deep text-white hover:bg-deep/90 disabled:opacity-50");

  return (
    <div className="grid gap-10">
      <Player />
      {session && !session.finished ? (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl bg-tint px-5 py-4">
          <p className="text-lg">
            <strong>You have a {session.items[0]?.subject} game to finish.</strong> Starting another
            one ends it.
          </p>
          <Link to="/game-room/play" className={buttonClass("cta")}>
            Carry on playing
          </Link>
        </div>
      ) : null}
      {competitions?.length ? (
        <section aria-labelledby="competitions">
          <h2 id="competitions" className="mb-4 text-3xl font-extrabold">
            Competitions
          </h2>
          <CompetitionList rows={competitions} />
        </section>
      ) : null}
      <section aria-labelledby="games" className="grid gap-6">
        <h2 id="games" className="text-3xl font-extrabold">
          Choose a game
        </h2>
        <div className="flex flex-wrap items-end gap-x-10 gap-y-5">
          <div className="w-full max-w-sm">
            <SelectField label="Choose your subject" value={slug} onChange={chooseSubject}>
              {subjects.map(({ name, slug }) => (
                <option key={slug} value={slug}>
                  {name}
                </option>
              ))}
            </SelectField>
          </div>
          <p className="min-h-11 text-lg" role="status">
            {best === null ? null : (
              <>
                Your stars in {subject?.name}: <Stars score={best} />
              </>
            )}
          </p>
        </div>
        <Grid>
          <GameCard index={0} colour="orange" face="⚡" name="Beat Your Best" about={about.best}>
            <Link to="/game-room/best" search={{ subject: slug }} className={button}>
              Play<span className="sr-only"> Beat Your Best</span>
            </Link>
          </GameCard>
          <GameCard index={1} colour="violet" face="⚔️" name="JAMB Duel" about={about.duel}>
            <Link to="/game-room/duel" search={{ subject: slug }} className={button}>
              Play<span className="sr-only"> JAMB Duel</span>
            </Link>
          </GameCard>
          {off ? null : (
            <>
              <GameCard
                index={2}
                colour="blue"
                face="🧠"
                name="Daily Brain Teaser"
                about={about.teaser}
              >
                <Link to="/game-room/teaser" className={button}>
                  {me.data?.left.teaser === 0 ? "See today’s answer" : "Play"}
                  <span className="sr-only"> Daily Brain Teaser</span>
                </Link>
              </GameCard>
              <GameCard
                index={3}
                colour="yellow"
                face="🔍"
                name="Spot the Mistake"
                about={about.mistake}
              >
                <Link to="/game-room/mistake" search={{ subject: slug }} className={button}>
                  Play<span className="sr-only"> Spot the Mistake</span>
                </Link>
              </GameCard>
              <GameCard
                index={4}
                colour="pink"
                face="🏛️"
                name="Unlock the Campus"
                about={about.campus}
              >
                <Link to="/game-room/campus" search={{ subject: slug }} className={button}>
                  Play<span className="sr-only"> Unlock the Campus</span>
                </Link>
              </GameCard>
              <GameCard index={5} colour="teal" face="🚩" name="Team Quest" about={about.quest}>
                <Link to="/game-room/team" className={button}>
                  {team.data ? team.data.name : "Join or create a team"}
                  <span className="sr-only">, Team Quest</span>
                </Link>
              </GameCard>
            </>
          )}
          <GameCard index={2} colour="violet" face="🎯" name="Topic challenge" about={about.topic}>
            <SelectField
              label={`Topic in ${subject?.name ?? "your subject"}`}
              value={topic || (subject?.topics[0] ?? "")}
              onChange={(event) => setTopic(event.target.value)}
            >
              {subject?.topics.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </SelectField>
            <button type="button" className={button} onClick={() => play("topic")}>
              Just practise<span className="sr-only"> Topic challenge</span>
            </button>
          </GameCard>
          <GameCard index={4} colour="orange" face="📖" name={readingText.title} about={about.book}>
            <button type="button" className={button} onClick={playBook}>
              Play<span className="sr-only"> {readingText.title}</span>
            </button>
          </GameCard>
          <GameCard index={3} colour="pink" face="🥊" name="Rematch" about={about.rematch}>
            <p className="break-words">
              {tough.length === 0
                ? `Nothing to win back in ${subject?.name}. Topics you score below 60% in will wait for you here.`
                : `Waiting for you: ${tough.slice(0, 4).join(", ")}${tough.length > 4 ? ` and ${tough.length - 4} more` : ""}.`}
            </p>
            <button
              type="button"
              disabled={tough.length === 0}
              className={button}
              onClick={() => play("rematch")}
            >
              Just practise<span className="sr-only"> Rematch</span>
            </button>
          </GameCard>
        </Grid>
      </section>
      {off ? null : (
        <section aria-labelledby="top">
          <h2 id="top" className="mb-4 text-3xl font-extrabold">
            🏆 Leaderboards
          </h2>
          <Boards first={subject?.name} />
        </section>
      )}
      <PlayWithOthers slug={slug} />
    </div>
  );
}
