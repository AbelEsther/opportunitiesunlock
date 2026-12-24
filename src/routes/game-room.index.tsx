import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Swords, Target, Zap } from "lucide-react";
import { useState } from "react";

import { SelectField } from "@/components/account/fields";
import { NeedsLogin } from "@/components/games/NeedsLogin";
import { PlayWithOthers } from "@/components/games/PlayWithOthers";
import { LiveNotices } from "@/components/live/parts";
import { buttonClass } from "@/components/site/buttons";
import { Stars } from "@/components/study/Stars";
import { WeekReminder } from "@/components/study/WeekReminder";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { site } from "@/lib/site";
import { bestGame, games, toughTopics, type Game } from "@/lib/study/games";
import { removeSession, useStudy, type StudyState } from "@/lib/study/store";
import { findBySlug, findSubject, subjects } from "@/lib/study/subjects";

const title = `${site.gamesLabel} | ${site.name}`;
const description = "Short JAMB question games: beat the clock, win stars and settle old scores.";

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

const icons = { speed: Zap, topic: Target, rematch: Swords };

function GameRoom() {
  const study = useStudy();
  return (
    <StudyPage
      title={site.gamesLabel}
      intro="Take a break and still get better. Each game is 10 questions and takes a few minutes."
    >
      <NeedsLogin>
        <WeekReminder />
        <LiveNotices />
        {study ? <Games study={study} /> : <Loading />}
      </NeedsLogin>
    </StudyPage>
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

  const play = (game: Game) => {
    removeSession("quick");
    void navigate({
      to: "/game-room/play",
      search: {
        subject: slug,
        game,
        ...(game === "topic" ? { topics: [topic || (subject?.topics[0] ?? "")] } : {}),
        ...(game === "rematch" ? { topics: tough } : {}),
      },
    });
  };

  return (
    <div>
      {session && !session.finished ? (
        <div className="mb-10 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl bg-tint px-5 py-4">
          <p className="text-lg">
            <strong>You have a {session.items[0]?.subject} game to finish.</strong> Starting another
            one ends it.
          </p>
          <Link to="/game-room/play" className={buttonClass("cta")}>
            Carry on playing
          </Link>
        </div>
      ) : null}
      <div className="flex flex-wrap items-end gap-x-10 gap-y-5">
        <div className="w-full max-w-sm">
          <SelectField
            label="Choose your subject"
            value={slug}
            onChange={(event) => {
              setSlug(event.target.value);
              setTopic("");
            }}
          >
            {subjects.map(({ name, slug }) => (
              <option key={slug} value={slug}>
                {name}
              </option>
            ))}
          </SelectField>
        </div>
        <p className="min-h-11 text-lg" role="status">
          {best === null ? (
            `No ${subject?.name} games played yet. Set your first score.`
          ) : (
            <>
              Your best in {subject?.name}: <strong>{best}%</strong> <Stars score={best} />
            </>
          )}
        </p>
      </div>
      <ul className="mt-8 grid gap-5 md:grid-cols-3">
        {games.map(({ id, name, about }) => {
          const Icon = icons[id];
          const locked = id === "rematch" && tough.length === 0;
          return (
            <li key={id} className="flex flex-col rounded-2xl border bg-tint p-6">
              <span className="arch flex h-16 w-12 items-center justify-center bg-deep text-deep-foreground">
                <Icon className="size-6" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-2xl font-bold">{name}</h2>
              <p className="mt-2 grow text-lg">{about}</p>
              {id === "topic" ? (
                <div className="mt-4">
                  <SelectField
                    label="Topic"
                    value={topic || (subject?.topics[0] ?? "")}
                    onChange={(event) => setTopic(event.target.value)}
                  >
                    {subject?.topics.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </SelectField>
                </div>
              ) : null}
              {id === "rematch" ? (
                <p className="mt-4 break-words">
                  {locked
                    ? `Nothing to win back in ${subject?.name}. Topics you score below 60% in will wait for you here.`
                    : `Waiting for you: ${tough.slice(0, 4).join(", ")}${tough.length > 4 ? ` and ${tough.length - 4} more` : ""}.`}
                </p>
              ) : null}
              <button
                type="button"
                disabled={locked}
                className={buttonClass(
                  "cta",
                  "mt-6 justify-self-start self-start disabled:opacity-50",
                )}
                onClick={() => play(id)}
              >
                Play
                <span className="sr-only"> {name}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <PlayWithOthers slug={slug} />
      <p className="mt-10 max-w-2xl text-muted-foreground">
        Win one star at 50%, two at 70% and three at 90%. Your scores go into{" "}
        <Link to="/my-progress" className="font-semibold text-primary underline underline-offset-4">
          {site.progressLabel}
        </Link>
        . Your end-of-week quiz is in your study plan, and opens when you finish that week’s study.
      </p>
    </div>
  );
}
