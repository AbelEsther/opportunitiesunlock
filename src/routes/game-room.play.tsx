import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { NeedsLogin } from "@/components/games/NeedsLogin";
import { AddToPlan } from "@/components/live/AddToPlan";
import { ExtraTimeChoice } from "@/components/live/ExtraTime";
import { buttonClass } from "@/components/site/buttons";
import { Stars } from "@/components/study/Stars";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { TestPage } from "@/components/study/TestPage";
import { site } from "@/lib/site";
import { GAME_QUESTIONS, games, type Game } from "@/lib/study/games";
import { percent, startQuickQuiz, weakTopics } from "@/lib/study/session";
import { useStudy } from "@/lib/study/store";
import { findBySlug, findSubject } from "@/lib/study/subjects";

type Search = {
  subject?: string | undefined;
  topics?: string[] | undefined;
  game?: Game | undefined;
};

const title = `Play | ${site.gamesLabel} | ${site.name}`;
const description = "A short round of JAMB questions.";

export const Route = createFileRoute("/game-room/play")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    subject: typeof search["subject"] === "string" ? search["subject"] : undefined,
    topics: Array.isArray(search["topics"])
      ? search["topics"].filter((topic): topic is string => typeof topic === "string")
      : undefined,
    game: games.find(({ id }) => id === search["game"])?.id,
  }),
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
  component: Play,
});

function Play() {
  const study = useStudy();
  const [extra, setExtra] = useState(0);
  const search = Route.useSearch();
  const session = study?.sessions["quick"];
  // A game already under way keeps its own subject.
  const subject = session
    ? findSubject(session.items[0]?.subject ?? "")
    : findBySlug(search.subject ?? "");
  const game = games.find(({ id }) => id === search.game) ?? games[1];
  const topics = subject?.topics.filter((topic) => search.topics?.includes(topic)) ?? [];
  const chosen = topics.length ? topics : (subject?.topics ?? []);
  const minutes = game.minutes + extra;
  const last = study?.results.filter(({ kind }) => kind === "quick").at(-1);
  const weak = last ? weakTopics(last).map(({ subject, topic }) => ({ subject, topic })) : [];
  const score = last ? percent(last.right, last.total) : 0;
  return (
    <StudyPage
      title={subject ? `${subject.name}${search.game ? `: ${game.name}` : " game"}` : "Play"}
    >
      <NeedsLogin>
        {!study ? (
          <Loading />
        ) : !subject ? (
          <div>
            <p className="text-lg">Choose a subject and a game to start.</p>
            <Link to="/game-room" className={buttonClass("cta", "mt-6")}>
              Go to the game room
            </Link>
          </div>
        ) : (
          <>
            {session?.finished && last ? (
              <p
                className="mb-6 flex flex-wrap items-center gap-3 text-xl font-semibold"
                role="status"
              >
                <Stars score={score} className="size-9" />
                {score >= 90
                  ? "Three stars. Brilliant!"
                  : score >= 50
                    ? "Well played. Can you win another star?"
                    : "Good try. Read the answers below, then play again."}
              </p>
            ) : null}
            <TestPage
              key={subject.slug}
              study={study}
              testKey="quick"
              subjects={[subject.name]}
              facts={[
                `There are up to ${GAME_QUESTIONS} questions, on ${topics.length ? topics.join(", ") : "all topics"}.`,
                `You have ${minutes} minutes. The clock stops if you leave the page.`,
                "The questions change each time, and new ones come first.",
              ]}
              choice={<ExtraTimeChoice value={extra} onChange={setExtra} />}
              startLabel="Start the game"
              create={(bank) =>
                startQuickQuiz(bank, subject.name, chosen, GAME_QUESTIONS, minutes, study.seen)
              }
              after={
                <>
                  <Link to="/game-room" className={buttonClass("cta")}>
                    Play another game
                  </Link>
                  {weak.length ? <AddToPlan topics={weak} /> : null}
                </>
              }
            />
          </>
        )}
      </NeedsLogin>
    </StudyPage>
  );
}
