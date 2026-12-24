import { Link } from "@tanstack/react-router";
import { Copy } from "lucide-react";
import { useState } from "react";

import { Ask } from "@/components/admin/Ask";
import { Field, FormError, SelectField } from "@/components/account/fields";
import { ReportConcern } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { tell, useMe, useMyTeam, usePlay, type Team } from "@/lib/games/data";
import { beginQuest, finish } from "@/lib/games/play.functions";
import { practiceRound } from "@/lib/games/practice";
import {
  ATTEMPTS,
  QUEST_EACH,
  QUEST_MINUTES,
  QUEST_QUESTIONS,
  TEAM_SIZE,
  type Outcome,
  type Paper,
} from "@/lib/games/rules";
import { isMissing } from "@/lib/live/api";
import { useStudy } from "@/lib/study/store";
import { subjects } from "@/lib/study/subjects";
import { cn } from "@/lib/utils";

import { Avatar, Confetti, Stage } from "./Art";
import { Explained, rememberTopics } from "./Explained";
import { Mode } from "./Mode";
import { Nickname } from "./Nickname";
import { Round } from "./Round";
import { TeamForm, teamArgs } from "./TeamForm";

type State =
  | { at: "home" }
  | {
      at: "play";
      paper: Paper;
      endsAt: number;
      subject: string;
      mark: ((answers: (number | null)[]) => Outcome) | null;
    }
  | { at: "done"; outcome: Outcome; subject: string; ranked: boolean };

/** Up to five students and one shared goal each week. They never see each other's names, and there is no chat. */
export function Quest({ code }: { code: string }) {
  const me = useMe(true);
  const team = useMyTeam();
  const study = useStudy();
  const [state, setState] = useState<State>({ at: "home" });
  const [picked, setPicked] = useState("");
  const { run, busy, error, setError } = usePlay();
  if (team.isError)
    return (
      <p className="text-lg">
        {isMissing(team.error)
          ? "Team Quest will open soon."
          : "We could not load your team. Check your connection."}
      </p>
    );
  if (team.data === undefined || me.isPending || !study) return <Loading />;
  const subject = picked || (study.setup?.subjects[0] ?? subjects[0]!.name);

  if (state.at === "play")
    return (
      <Round
        key={state.paper.round}
        id={state.paper.round}
        questions={state.paper.questions}
        seconds={state.paper.seconds}
        endsAt={state.endsAt}
        onDone={async (answers) => {
          let outcome = state.mark?.(answers) ?? null;
          if (!outcome) {
            const result = await finish({ data: { id: state.paper.round, answers } });
            if (!result.ok && result.error === "GAME_FAILED") return false;
            void me.refetch();
            await team.refetch();
            if (!result.ok || !result.value) {
              setError("Your answers did not reach us in time, so this round does not count.");
              setState({ at: "home" });
              return true;
            }
            outcome = result.value;
          }
          rememberTopics(state.subject, outcome);
          setState({ at: "done", outcome, subject: state.subject, ranked: !state.mark });
          window.scrollTo(0, 0);
          return true;
        }}
      />
    );
  if (state.at === "done") {
    const { outcome, ranked } = state;
    const won = ranked && team.data?.done;
    return (
      <div className="grid gap-10">
        {won ? <Confetti /> : null}
        <Stage faces={["🚩", "🤝", "🏆", "🎉"]}>
          <p className="text-lg">{state.subject}</p>
          <h2 className="game-pop mt-1 text-5xl font-extrabold">
            {outcome.correct} of {outcome.marked.length} right
          </h2>
          <p className="mt-3 text-xl font-semibold">
            {!ranked
              ? "This was practice, so it does not count for your team."
              : won
                ? `${team.data?.name} has reached this week’s goal!`
                : `You added ${outcome.correct} right answers and ${outcome.xp} XP to your team.`}
          </p>
          <button
            type="button"
            className={buttonClass("cta", "mt-6")}
            onClick={() => setState({ at: "home" })}
          >
            {team.data ? "Back to your team" : "Back"}
          </button>
        </Stage>
        <Explained marked={outcome.marked} />
        <ReportConcern />
      </div>
    );
  }

  const practise = async () => {
    setError("");
    try {
      const { paper, mark } = await practiceRound(subject, QUEST_QUESTIONS, QUEST_MINUTES);
      setState({ at: "play", paper, mark, subject, endsAt: Date.now() + paper.left * 1000 });
    } catch {
      setError("The questions did not load. Check your connection, then try again.");
    }
  };
  const ranked = async () => {
    const got = await run(() => beginQuest({ data: { subject } }));
    if (!got) return;
    const { paper, subject: played } = got.value;
    setState({
      at: "play",
      paper,
      mark: null,
      subject: played,
      endsAt: Date.now() + paper.left * 1000,
    });
  };

  if (me.data?.can_rank && !me.data.profile) return <Nickname />;
  const mine = team.data;
  return (
    <div className="grid gap-10">
      {mine ? <Progress team={mine} /> : <Start code={code} can={me.data?.can_rank === true} />}
      <section aria-labelledby="play" className="grid gap-5">
        <h2 id="play" className="text-3xl font-extrabold">
          {mine ? "Play a round for your team" : "Try a round"}
        </h2>
        <div className="max-w-sm">
          <SelectField
            label="Subject"
            value={subject}
            onChange={(event) => setPicked(event.target.value)}
          >
            {subjects.map(({ name }) => (
              <option key={name}>{name}</option>
            ))}
          </SelectField>
        </div>
        <FormError>{error}</FormError>
        <Mode
          me={me.data}
          game="quest"
          busy={busy}
          canRank={(mine?.members.length ?? 0) >= 2}
          ranked={
            !mine
              ? "Create or join a team first."
              : mine.members.length < 2
                ? "Your team needs one more student first. Share your team code."
                : `${QUEST_QUESTIONS} questions in ${QUEST_MINUTES} minutes. Every right answer counts for your team, and you earn XP too.`
          }
          practise="Play as often as you like. It does not count for your team."
          onRanked={() => void ranked()}
          onPractise={() => void practise()}
        />
      </section>
      {mine ? <Leave team={mine} /> : null}
    </div>
  );
}

function Start({ code, can }: { code: string; can: boolean }) {
  const [typed, setTyped] = useState(code);
  const [found, setFound] = useState<{ team: Team; code: string } | null>(null);
  const [making, setMaking] = useState(false);
  const join = usePlay();
  const make = usePlay();
  const look = async () => {
    const wanted = typed.trim().toUpperCase();
    const got = await join.run(() => tell<Team>("play_look_team", { p_code: wanted }));
    setFound(got ? { team: got.value, code: wanted } : null);
  };
  return (
    <div className="grid gap-8">
      <Stage faces={["🚩", "🤝", "🏆", "⭐"]}>
        <h2 className="max-w-2xl text-4xl font-extrabold">Reach the goal together</h2>
        <ul className="mt-4 grid gap-1 text-lg">
          <li>🤝 A team has 2 to {TEAM_SIZE} students, from any school.</li>
          <li>
            🎯 Each of you can play {ATTEMPTS} rounds a week. The goal is {QUEST_EACH} right answers
            for each member.
          </li>
          <li>🎭 You see each other’s nicknames only. There is no chat in a team.</li>
        </ul>
      </Stage>
      {can ? (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <form
            className="grid gap-4 rounded-3xl border-2 p-6"
            onSubmit={(event) => {
              event.preventDefault();
              void look();
            }}
          >
            <h2 className="text-2xl font-extrabold">Join a team</h2>
            <Field
              label="Team code"
              required
              autoComplete="off"
              autoCapitalize="characters"
              maxLength={12}
              value={typed}
              onChange={(event) => {
                setTyped(event.target.value);
                setFound(null);
              }}
            />
            <FormError>{join.error}</FormError>
            {found ? (
              <div className="game-pop grid gap-4 rounded-2xl bg-tint p-4" role="status">
                <p className="flex items-center gap-3">
                  <Avatar player={found.team} />
                  <span className="min-w-0">
                    <strong className="block text-xl">{found.team.name}</strong>
                    {found.team.members.length} of {TEAM_SIZE} students
                    {found.team.members.length
                      ? `: ${found.team.members.map(({ nickname }) => nickname).join(", ")}`
                      : ""}
                  </span>
                </p>
                <button
                  type="button"
                  disabled={join.busy}
                  className={buttonClass("cta", "justify-self-start")}
                  onClick={() =>
                    void join.run(() => tell("play_join_team", { p_code: found.code }))
                  }
                >
                  Join this team
                </button>
              </div>
            ) : (
              <button
                type="submit"
                disabled={join.busy}
                className={buttonClass("cta", "justify-self-start")}
              >
                Find the team
              </button>
            )}
          </form>
          <div className="grid gap-4 rounded-3xl border-2 p-6">
            <h2 className="text-2xl font-extrabold">Create a team</h2>
            {making ? (
              <TeamForm
                busy={make.busy}
                error={make.error}
                onMake={(choice) => void make.run(() => tell("play_make_team", teamArgs(choice)))}
              />
            ) : (
              <>
                <p>Pick a name, then share the code with students you want in it.</p>
                <button
                  type="button"
                  className={buttonClass("outline", "justify-self-start")}
                  onClick={() => setMaking(true)}
                >
                  Create a team
                </button>
              </>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function Progress({ team }: { team: Team }) {
  const percent = Math.min(100, Math.round((team.right / team.goal) * 100));
  return (
    <>
      {team.done ? <Confetti /> : null}
      <Stage faces={["🚩", "🤝", "🏆", "⭐"]}>
        <div className="flex flex-wrap items-center gap-5">
          <Avatar player={team} className="game-float size-24 text-6xl" />
          <div className="min-w-0 flex-1 basis-56">
            <h2 className="break-words text-4xl font-extrabold">{team.name}</h2>
            <p className="mt-1 text-lg">
              {team.xp.toLocaleString("en-GB")} XP in all
              {team.weeks_done
                ? `, and ${team.weeks_done} ${team.weeks_done === 1 ? "weekly goal" : "weekly goals"} reached`
                : ""}
            </p>
          </div>
          <Link
            to="/game-room/leaderboards"
            search={{ board: "team" }}
            className={buttonClass("light")}
          >
            🏆 Team leaderboard
          </Link>
        </div>
        <p className="mt-8 text-2xl font-extrabold">
          {team.done
            ? "🎉 You reached this week’s goal!"
            : `${team.right} of ${team.goal} right answers`}
        </p>
        <div
          role="progressbar"
          aria-label="This week’s goal"
          aria-valuenow={Math.min(team.right, team.goal)}
          aria-valuemax={team.goal}
          className="mt-3 h-7 overflow-hidden rounded-full bg-white/25"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#facc15] to-[#f7941d] transition-[width] duration-700 motion-reduce:transition-none"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="mt-3">
          A new goal starts every Monday at midnight, Nigerian time.
          {team.subjects.length ? ` Played this week: ${team.subjects.join(", ")}.` : ""}
        </p>
      </Stage>
      <section aria-labelledby="members">
        <h2 id="members" className="text-3xl font-extrabold">
          What each of you has added this week
        </h2>
        <Members team={team} />
        {team.code && team.members.length < TEAM_SIZE ? <Share team={team} /> : null}
      </section>
    </>
  );
}

export function Members({
  team,
  action,
}: {
  team: Team;
  action?: (member: Team["members"][number]) => React.ReactNode;
}) {
  const most = Math.max(QUEST_EACH, ...team.members.map(({ right }) => right));
  return (
    <ul className="mt-4 grid max-w-3xl gap-3">
      {team.members.map((member, index) => (
        <li
          key={member.nickname + index}
          style={{ "--i": index } as React.CSSProperties}
          className={cn(
            "game-pop flex flex-wrap items-center gap-3 rounded-2xl border-2 px-4 py-3",
            member.me ? "border-cta bg-cta/15" : "",
          )}
        >
          <Avatar player={member} />
          <div className="min-w-0 flex-1 basis-40">
            <p className="flex flex-wrap items-baseline justify-between gap-x-4 text-lg leading-tight">
              <strong className="break-words">
                {member.nickname}
                {member.me ? " (you)" : ""}
              </strong>
              <span>
                {member.rounds
                  ? `${member.right} right, ${member.xp} XP`
                  : "Has not played yet this week"}
              </span>
            </p>
            {member.real ? <p className="text-muted-foreground">{member.real}</p> : null}
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${(member.right / most) * 100}%` }}
              />
            </div>
          </div>
          {action?.(member)}
        </li>
      ))}
    </ul>
  );
}

export function Share({ team }: { team: Team }) {
  const [copied, setCopied] = useState(false);
  const link = () => `${window.location.origin}/game-room/team?code=${team.code ?? ""}`;
  return (
    <div className="mt-6 max-w-3xl rounded-2xl bg-tint p-5">
      <h3 className="text-xl font-bold">Invite students to this team</h3>
      <p className="mt-2">
        Team code: <strong className="font-mono text-2xl tracking-widest">{team.code}</strong>
      </p>
      <button
        type="button"
        className={buttonClass("outline", "mt-3 bg-background")}
        onClick={() =>
          void navigator.clipboard.writeText(link()).then(
            () => setCopied(true),
            () => setCopied(false),
          )
        }
      >
        <Copy className="size-5" aria-hidden="true" />
        {copied ? "Copied" : "Copy the link"}
      </button>
      <p className="mt-3 text-muted-foreground">
        Share it only with students you know. They need an approved student account.
      </p>
    </div>
  );
}

function Leave({ team }: { team: Team }) {
  const { run, busy, error } = usePlay();
  return (
    <div>
      <FormError>{error}</FormError>
      <Ask
        label="Leave this team"
        title={`Leave ${team.name}?`}
        busy={busy}
        onYes={() => void run(() => tell("play_leave_team", {}))}
      >
        What you have added stays with the team, and you keep your own XP. You can then join or
        create another team.
      </Ask>
    </div>
  );
}
