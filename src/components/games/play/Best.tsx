import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { FormError, SelectField } from "@/components/account/fields";
import { ReportConcern } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { usePlay, useMe, type Me } from "@/lib/games/data";
import { beginBest, finish } from "@/lib/games/play.functions";
import {
  BEST_QUESTIONS,
  BEST_SECONDS,
  bestPoints,
  mark,
  mixedOrder,
  pick,
  RIGHT,
  show,
  WRONG_IN_BEST,
  type Outcome,
  type Paper,
} from "@/lib/games/rules";
import { findSubject, loadBank, subjects } from "@/lib/study/subjects";

import { Confetti, Stage } from "./Art";
import { Explained, rememberTopics } from "./Explained";
import { Mode } from "./Mode";
import { Nickname } from "./Nickname";
import { Round } from "./Round";

const KEY = "unlockjamb-practice-best";
const practiceBests = (): Record<string, number> => {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Record<string, number>;
  } catch {
    return {};
  }
};

type Game = {
  paper: Paper;
  endsAt: number;
  ranked: boolean;
  mark: (answers: (number | null)[]) => Outcome;
};
type State =
  | { at: "choose" }
  | { at: "nickname" }
  | { at: "play"; game: Game }
  | { at: "done"; outcome: Outcome; ranked: boolean; before: number };

/** 60 seconds against your own best score. */
export function Best({ first }: { first: string }) {
  const me = useMe(true);
  const [subject, setSubject] = useState(findSubject(first)?.name ?? subjects[0]!.name);
  const [state, setState] = useState<State>({ at: "choose" });
  const [practice, setPractice] = useState<Record<string, number>>({});
  const { run, busy, error, setError } = usePlay();
  useEffect(() => setPractice(practiceBests()), []);
  if (me.isPending) return <Loading />;
  const data: Me | undefined = me.data;
  const ranked = async () => {
    if (!data?.profile) return setState({ at: "nickname" });
    const got = await run(() => beginBest({ data: { subject } }));
    if (!got) return;
    setState({
      at: "play",
      game: {
        paper: got.value,
        endsAt: Date.now() + got.value.left * 1000,
        ranked: true,
        mark: () => ({ points: 0, xp: 0, correct: 0, wrong: 0, marked: [] }),
      },
    });
  };
  const practise = async () => {
    setError("");
    try {
      const chosen = pick((await loadBank([subject]))[subject] ?? [], BEST_QUESTIONS, {
        short: true,
      });
      const orders = chosen.map(() => mixedOrder());
      setState({
        at: "play",
        game: {
          paper: {
            round: `practice-${Date.now()}`,
            left: BEST_SECONDS,
            seconds: BEST_SECONDS,
            questions: chosen.map((question, i) => show(question, orders[i]!)),
          },
          endsAt: Date.now() + BEST_SECONDS * 1000,
          ranked: false,
          mark: (answers) => {
            const marked = chosen
              .map((question, i) => mark(question, orders[i]!, answers[i] ?? null))
              .filter((row) => row.chosen !== null);
            const correct = marked.filter(({ chosen, right }) => chosen === right).length;
            const wrong = marked.length - correct;
            return { points: bestPoints(correct, wrong), xp: 0, correct, wrong, marked };
          },
        },
      });
    } catch {
      setError("The questions did not load. Check your connection, then try again.");
    }
  };

  if (state.at === "nickname") return <Nickname onDone={() => setState({ at: "choose" })} />;
  if (state.at === "play") {
    const { game } = state;
    const before = game.ranked ? (data?.best[subject] ?? 0) : (practice[subject] ?? 0);
    return (
      <Round
        key={game.paper.round}
        id={game.paper.round}
        questions={game.paper.questions}
        seconds={game.paper.seconds}
        endsAt={game.endsAt}
        quick
        onDone={async (answers) => {
          let outcome = game.mark(answers);
          if (game.ranked) {
            const result = await finish({ data: { id: game.paper.round, answers } });
            if (!result.ok && result.error === "GAME_FAILED") return false;
            if (result.ok && result.value) outcome = result.value;
            else setError("Your answers did not reach us in time, so this game does not count.");
            void me.refetch();
          } else if (outcome.points > before) {
            const next = { ...practice, [subject]: outcome.points };
            setPractice(next);
            try {
              window.localStorage.setItem(KEY, JSON.stringify(next));
            } catch {
              // It is kept while the page is open.
            }
          }
          rememberTopics(subject, outcome);
          setState({ at: "done", outcome, ranked: game.ranked, before });
          window.scrollTo(0, 0);
          return true;
        }}
      />
    );
  }
  if (state.at === "done") {
    const { outcome, before } = state;
    const record = outcome.points > before;
    return (
      <div className="grid gap-10">
        {record ? <Confetti /> : null}
        <Stage faces={["⚡", "🎯", "🏆", "🎉"]}>
          <p className="text-lg">{subject}</p>
          <h2 className="game-pop mt-1 text-5xl font-extrabold">{outcome.points} points</h2>
          <p className="mt-3 text-xl font-semibold">
            {record
              ? before
                ? `A new best! You beat ${before}.`
                : "Your first score. Now beat it!"
              : before
                ? `Your best is ${before}. Try again!`
                : "No points this time. Skip the ones you do not know, and try again."}
          </p>
          <p className="mt-2">
            {outcome.correct} right, {outcome.wrong} wrong.
            {state.ranked ? ` ${outcome.xp} XP added.` : " This was practice, so no XP."}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              className={buttonClass("cta")}
              onClick={() => setState({ at: "choose" })}
            >
              Play again
            </button>
            {state.ranked ? (
              <Link to="/game-room/leaderboards" className={buttonClass("light")}>
                See the leaderboards
              </Link>
            ) : null}
          </div>
        </Stage>
        <FormError>{error}</FormError>
        <Explained marked={outcome.marked} />
        <ReportConcern />
      </div>
    );
  }
  const best = data?.best[subject];
  return (
    <div className="grid gap-8">
      <Stage faces={["⚡", "⏱️", "🎯", "🔥"]}>
        <h2 className="text-4xl font-extrabold">60 seconds. How many can you get?</h2>
        <ul className="mt-4 grid gap-1 text-lg">
          <li>
            ✅ {RIGHT} points for each right answer, ❌ {WRONG_IN_BEST} points off for a wrong one.
          </li>
          <li>⏭️ Skipping costs nothing, so do not guess.</li>
        </ul>
        <p className="mt-5 text-xl font-bold">
          {best ? `Your ranked best in ${subject}: ${best}` : `No ranked score in ${subject} yet.`}
          {practice[subject] ? ` Practice best: ${practice[subject]}.` : ""}
        </p>
      </Stage>
      <div className="max-w-sm">
        <SelectField
          label="Subject"
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
        >
          {subjects.map(({ name }) => (
            <option key={name}>{name}</option>
          ))}
        </SelectField>
      </div>
      <FormError>{error}</FormError>
      <Mode
        me={data}
        game="best"
        busy={busy}
        ranked="Earn XP and climb the leaderboards."
        practise="Play as often as you like. Only you see the score."
        onRanked={() => void ranked()}
        onPractise={() => void practise()}
      />
    </div>
  );
}
