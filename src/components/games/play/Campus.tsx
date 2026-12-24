import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { FormError, SelectField } from "@/components/account/fields";
import { ReportConcern } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { campusTopics, isOpen, nextPlace, places, type PlaceId } from "@/lib/games/campus";
import { useCampus, useMe, usePlay } from "@/lib/games/data";
import { beginCampus, finish } from "@/lib/games/play.functions";
import { practiceRound } from "@/lib/games/practice";
import type { Outcome, Paper } from "@/lib/games/rules";
import { isMissing } from "@/lib/live/api";
import { wat } from "@/lib/live/time";
import { findSubject, subjects } from "@/lib/study/subjects";

import { Confetti, Stage } from "./Art";
import { CampusMap } from "./CampusMap";
import { Explained, rememberTopics } from "./Explained";
import { Mode } from "./Mode";
import { Nickname } from "./Nickname";
import { Round } from "./Round";

type Game = {
  paper: Paper;
  endsAt: number;
  place: PlaceId;
  /** Set for practice, which is marked here and opens nothing. */
  mark: ((answers: (number | null)[]) => Outcome) | null;
};
type State =
  | { at: "map"; fresh: PlaceId | null }
  | { at: "nickname" }
  | { at: "play"; game: Game }
  | { at: "done"; outcome: Outcome; place: PlaceId; ranked: boolean };

const find = (id: PlaceId) => places.find((place) => place.id === id)!;

/** One campus for each subject. Places open in order, each with its own challenge. */
export function Campus({ first }: { first: string }) {
  const me = useMe(true);
  const campus = useCampus();
  const [name, setName] = useState(findSubject(first)?.name ?? subjects[0]!.name);
  const [chosen, setChosen] = useState<PlaceId | null>(null);
  const [topic, setTopic] = useState("");
  const [state, setState] = useState<State>({ at: "map", fresh: null });
  const { run, busy, error, setError } = usePlay();
  if (campus.isError)
    return (
      <p className="text-lg">
        {isMissing(campus.error)
          ? "Unlock the Campus will open soon."
          : "We could not load your campus. Check your connection."}
      </p>
    );
  if (!campus.data || me.isPending) return <Loading />;

  const subject = findSubject(name) ?? subjects[0]!;
  const mine = campus.data[name] ?? [];
  const opened = mine.map(({ place }) => place);
  const next = nextPlace(opened);
  const at = find(chosen ?? next?.id ?? "hall");
  const free = campusTopics(
    subject.topics,
    mine.map((row) => row.topic),
  );
  const picked = free.includes(topic) ? topic : (free[0] ?? "");
  const change = (value: string) => {
    setName(value);
    setChosen(null);
    setTopic("");
    setError("");
    setState({ at: "map", fresh: null });
  };

  const ranked = async () => {
    if (!me.data?.profile) return setState({ at: "nickname" });
    const got = await run(() =>
      beginCampus({ data: { subject: name, place: at.id, topic: at.whole ? null : picked } }),
    );
    if (!got) return;
    const paper = got.value;
    setState({
      at: "play",
      game: { paper, endsAt: Date.now() + paper.left * 1000, place: at.id, mark: null },
    });
  };
  const practise = async () => {
    setError("");
    try {
      const { paper, mark } = await practiceRound(
        name,
        at.count,
        at.minutes,
        at.whole ? [] : [picked],
      );
      setState({
        at: "play",
        game: { paper, endsAt: Date.now() + paper.left * 1000, place: at.id, mark },
      });
    } catch {
      setError("The questions did not load. Check your connection, then try again.");
    }
  };

  if (state.at === "nickname")
    return <Nickname onDone={() => setState({ at: "map", fresh: null })} />;
  if (state.at === "play") {
    const { game } = state;
    return (
      <Round
        key={game.paper.round}
        id={game.paper.round}
        questions={game.paper.questions}
        seconds={game.paper.seconds}
        endsAt={game.endsAt}
        onDone={async (answers) => {
          let outcome = game.mark?.(answers) ?? null;
          if (!outcome) {
            const result = await finish({ data: { id: game.paper.round, answers } });
            if (!result.ok && result.error === "GAME_FAILED") return false;
            void me.refetch();
            await campus.refetch();
            if (!result.ok || !result.value) {
              setError("Your answers did not reach us in time, so this challenge does not count.");
              setState({ at: "map", fresh: null });
              return true;
            }
            outcome = result.value;
          }
          rememberTopics(name, outcome);
          setState({ at: "done", outcome, place: game.place, ranked: !game.mark });
          window.scrollTo(0, 0);
          return true;
        }}
      />
    );
  }
  if (state.at === "done") {
    const { outcome, ranked, place: id } = state;
    const place = find(id);
    const passed = outcome.correct >= place.pass;
    // The database decides, not this page.
    const unlocked = ranked && opened.includes(id);
    const all = unlocked && !next;
    return (
      <div className="grid gap-10">
        {unlocked ? <Confetti /> : null}
        <Stage faces={["🏛️", "🔑", "🎓", "🎉"]}>
          <p className="text-lg">
            {name}, {place.name}
          </p>
          <h2 className="game-pop mt-1 text-5xl font-extrabold">
            {all
              ? "The whole campus is yours!"
              : unlocked
                ? `You unlocked the ${place.name}!`
                : `${outcome.correct} of ${place.count}`}
          </h2>
          <p className="mt-3 text-xl font-semibold">
            {unlocked
              ? `${outcome.correct} of ${place.count} right.${next ? ` Next stop: the ${next.name}.` : ""}`
              : passed
                ? "That is enough to unlock it. Now do it in a ranked game."
                : `You need ${place.pass} right to unlock the ${place.name}. Read the answers below, then try again.`}
          </p>
          <p className="mt-2">
            {ranked ? `${outcome.xp} XP added.` : "This was practice, so nothing was unlocked."}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              className={buttonClass("cta")}
              onClick={() => {
                setChosen(unlocked ? null : id);
                if (unlocked) setTopic("");
                setState({ at: "map", fresh: unlocked ? id : null });
              }}
            >
              Back to the campus
            </button>
            {ranked ? (
              <Link to="/game-room/leaderboards" className={buttonClass("light")}>
                See the leaderboards
              </Link>
            ) : null}
          </div>
        </Stage>
        <Explained marked={outcome.marked} />
        <ReportConcern />
      </div>
    );
  }

  const open = isOpen(at.id, opened);
  const row = mine.find(({ place }) => place === at.id);
  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div className="w-full max-w-sm">
          <SelectField
            label="Subject"
            value={name}
            onChange={(event) => change(event.target.value)}
          >
            {subjects.map((item) => (
              <option key={item.name}>{item.name}</option>
            ))}
          </SelectField>
        </div>
        <p className="min-h-11 text-lg" role="status">
          <strong>
            {opened.length + 1} of {places.length} places open
          </strong>{" "}
          on your {name} campus
        </p>
      </div>
      <CampusMap
        opened={opened}
        chosen={at.id}
        fresh={state.fresh}
        onChoose={(place) => {
          setChosen(place);
          setError("");
        }}
      />
      <section aria-labelledby="place" aria-live="polite" className="grid gap-5">
        <div>
          <h2 id="place" className="text-3xl font-extrabold">
            {open ? "🔓" : "🔒"} {at.name}
          </h2>
          <p className="mt-2 max-w-2xl text-lg">
            {at.id === "gate"
              ? "Welcome! The gate is always open. Follow the road, and unlock one place at a time."
              : row
                ? `You unlocked this ${row.topic ? `with ${row.topic}` : `with a challenge on all of ${name}`} on ${wat(row.at)}.`
                : at.id !== next?.id
                  ? `Unlock the ${next?.name ?? "place before it"} first. Then you can come here.`
                  : at.whole
                    ? `Answer ${at.count} questions from all of ${name}. Get ${at.pass} right in ${at.minutes} minutes to unlock it.`
                    : `Choose a topic and answer ${at.count} questions. Get ${at.pass} right in ${at.minutes} minutes to unlock it. Each topic can open one place.`}
          </p>
          {opened.length === places.length - 1 && at.id === "hall" ? (
            <p className="mt-2 text-lg font-semibold">
              🎓 You have opened the whole {name} campus. Try another subject!
            </p>
          ) : null}
        </div>
        {at.id === next?.id ? (
          <>
            {at.whole ? null : (
              <div className="max-w-sm">
                <SelectField
                  label="Topic"
                  value={picked}
                  onChange={(event) => setTopic(event.target.value)}
                >
                  {free.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </SelectField>
              </div>
            )}
            <FormError>{error}</FormError>
            <Mode
              me={me.data}
              game="campus"
              busy={busy}
              ranked="Unlock this place and earn XP. If you do not get enough right, you can try again."
              practise="Get ready first. Only you see the score, and it does not unlock anything."
              onRanked={() => void ranked()}
              onPractise={() => void practise()}
            />
          </>
        ) : next ? (
          <button
            type="button"
            className={buttonClass("cta", "justify-self-start")}
            onClick={() => setChosen(null)}
          >
            Go to the {next.name}
          </button>
        ) : null}
      </section>
    </div>
  );
}
