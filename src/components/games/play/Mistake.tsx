import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { FormError, SelectField } from "@/components/account/fields";
import { ReportConcern } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { friendly } from "@/lib/account/details";
import { tell, useMe, useMistakeSubjects, usePlay, type Item } from "@/lib/games/data";
import {
  FAST,
  MISTAKE_MINUTES,
  MISTAKE_QUESTIONS,
  RIGHT,
  type Asked,
  type Marked,
  type Outcome,
  type Paper,
} from "@/lib/games/rules";
import { isMissing } from "@/lib/live/api";

import { Confetti, Stage } from "./Art";
import { Explained, rememberTopics } from "./Explained";
import { Mode } from "./Mode";
import { Nickname } from "./Nickname";
import { Round } from "./Round";

type Game = {
  id: string;
  seconds: number;
  endsAt: number;
  questions: Asked[];
  /** For practice, whose answers are marked by the database too. */
  items: Item[] | null;
};
type State =
  | { at: "choose" }
  | { at: "nickname" }
  | { at: "play"; game: Game }
  | { at: "done"; outcome: Outcome; ranked: boolean };

/** Four lines, and one of them is wrong. */
export function Mistake({ first }: { first: string }) {
  const me = useMe(true);
  const subjects = useMistakeSubjects();
  const [chosen, setChosen] = useState(first);
  const [state, setState] = useState<State>({ at: "choose" });
  const [late, setLate] = useState("");
  const { run, busy, error } = usePlay();
  if (subjects.isError)
    return (
      <p className="text-lg">
        {isMissing(subjects.error)
          ? "Spot the Mistake will open soon."
          : "We could not load this game. Check your connection."}
      </p>
    );
  if (!subjects.data || me.isPending) return <Loading />;
  if (!subjects.data.length)
    return (
      <p className="text-lg">Spot the Mistake will open soon. We are checking its questions.</p>
    );
  const subject = subjects.data.includes(chosen) ? chosen : subjects.data[0]!;

  const ranked = async () => {
    if (!me.data?.profile) return setState({ at: "nickname" });
    setLate("");
    const got = await run(() => tell<Paper>("mistake_start", { p_subject: subject }));
    if (!got) return;
    const { round, seconds, left, questions } = got.value;
    setState({
      at: "play",
      game: { id: round, seconds, endsAt: Date.now() + left * 1000, questions, items: null },
    });
  };
  const practise = async () => {
    setLate("");
    const got = await run(() =>
      tell<Item[]>("item_practice", { p_kind: "mistake", p_subject: subject }),
    );
    if (!got?.value.length) return;
    const seconds = MISTAKE_MINUTES * 60;
    setState({
      at: "play",
      game: {
        id: `practice-${Date.now()}`,
        seconds,
        endsAt: Date.now() + seconds * 1000,
        questions: got.value,
        items: got.value,
      },
    });
  };

  if (state.at === "nickname") return <Nickname onDone={() => setState({ at: "choose" })} />;
  if (state.at === "play") {
    const { game } = state;
    return (
      <Round
        key={game.id}
        id={game.id}
        questions={game.questions}
        seconds={game.seconds}
        endsAt={game.endsAt}
        lines
        onDone={async (answers) => {
          let outcome: Outcome;
          if (game.items) {
            const got = await tell<Marked[]>("item_check", {
              p_items: game.items.map(({ id }) => id),
              p_answers: answers,
            });
            if (!got.ok && !/^[A-Z][A-Z_]+$/.test(got.error)) return false;
            if (!got.ok) {
              setLate(friendly({ message: got.error }));
              setState({ at: "choose" });
              return true;
            }
            const correct = got.value.filter((row) => row.chosen === row.right).length;
            const wrong = got.value.filter((row) => row.chosen !== null).length - correct;
            outcome = { points: correct * RIGHT, xp: 0, correct, wrong, marked: got.value };
          } else {
            const got = await tell<Outcome>("mistake_finish", {
              p_round: game.id,
              p_answers: answers,
            });
            // Anything that is not one of our own reasons is a lost connection, so it tries again.
            if (!got.ok && !/^[A-Z][A-Z_]+$/.test(got.error)) return false;
            void me.refetch();
            if (!got.ok) {
              setLate(friendly({ message: got.error }));
              setState({ at: "choose" });
              return true;
            }
            outcome = got.value;
          }
          rememberTopics(subject, outcome);
          setState({ at: "done", outcome, ranked: !game.items });
          window.scrollTo(0, 0);
          return true;
        }}
      />
    );
  }
  if (state.at === "done") {
    const { outcome } = state;
    const all = outcome.correct === outcome.marked.length;
    return (
      <div className="grid gap-10">
        {all ? <Confetti /> : null}
        <Stage faces={["🔍", "🕵️", "✏️", "🏆"]}>
          <p className="text-lg">{subject}</p>
          <h2 className="game-pop mt-1 text-5xl font-extrabold">{outcome.points} points</h2>
          <p className="mt-3 text-xl font-semibold">
            {all
              ? "You found every mistake!"
              : `You found ${outcome.correct} of ${outcome.marked.length} mistakes.`}
          </p>
          <p className="mt-2">
            {state.ranked ? `${outcome.xp} XP added.` : "This was practice, so no XP."}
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
        <Explained marked={outcome.marked} lines />
        <ReportConcern />
      </div>
    );
  }
  return (
    <div className="grid gap-8">
      <Stage faces={["🔍", "🕵️", "✏️", "💡"]}>
        <h2 className="text-4xl font-extrabold">One line is wrong. Can you find it?</h2>
        <ul className="mt-4 grid gap-1 text-lg">
          <li>
            🔍 {MISTAKE_QUESTIONS} problems in {MISTAKE_MINUTES} minutes. Tap the line with the
            mistake.
          </li>
          <li>
            ✅ {RIGHT} points for each one you find, and up to {FAST} more if you finish fast.
          </li>
          <li>💡 Then we show you how to put each one right.</li>
        </ul>
      </Stage>
      <div className="max-w-sm">
        <SelectField
          label="Subject"
          value={subject}
          onChange={(event) => setChosen(event.target.value)}
        >
          {subjects.data.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </SelectField>
      </div>
      <FormError>{error || late}</FormError>
      <Mode
        me={me.data}
        game="mistake"
        busy={busy}
        ranked="Earn XP and climb the leaderboards. A problem you have seen in the last 14 days gives no XP."
        practise="Only you see the score. Problems you practise give no XP for 14 days."
        onRanked={() => void ranked()}
        onPractise={() => void practise()}
      />
    </div>
  );
}
