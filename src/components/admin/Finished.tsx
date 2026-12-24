import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { buttonClass } from "@/components/site/buttons";
import type { FinishedTab } from "@/lib/account/admin-sections";
import { classState, useClassBoard, useQuizBoard, type BoardQuiz } from "@/lib/account/class-board";
import { lasts, useNow, wat } from "@/lib/live/time";

import { BoardState, hostLine, plural, Tabs } from "./board";
import { ClassRow } from "./ClassDesk";
import { matches, SearchBox } from "./SearchBox";

/** Quizzes and classes that are over: who made them, when they were, and how many took part. */
export function Finished({ tab, group = false }: { tab: FinishedTab; group?: boolean }) {
  const now = useNow();
  const quizzes = useQuizBoard(group);
  const board = useClassBoard(group);
  const [search, setSearch] = useState("");
  const classes = board.data?.classes.filter((item) => classState(item, now) === "completed");
  const query = tab === "quizzes" ? quizzes : board;
  const shownQuizzes = (quizzes.data ?? []).filter((item) =>
    matches(search, [item.title, item.subject, hostLine(item)]),
  );
  const shownClasses = (classes ?? []).filter((item) =>
    matches(search, [item.title, item.subject, item.topic, item.teacher, hostLine(item)]),
  );
  return (
    <section aria-labelledby="finished">
      <h2 id="finished" className="text-3xl font-bold">
        Class and quiz reports
      </h2>
      <p className="mb-6 mt-2 max-w-2xl text-lg">
        {group
          ? "Your group’s live quizzes and classes that are over, and your teachers’ own."
          : "Live quizzes and classes that are over."}{" "}
        Times are Nigerian time.
      </p>
      <Tabs
        section="reports"
        group={group}
        tab={tab}
        tabs={[
          ["quizzes", `Completed quizzes${quizzes.data ? ` (${quizzes.data.length})` : ""}`],
          ["classes", `Completed classes${classes ? ` (${classes.length})` : ""}`],
        ]}
      />
      {!query.data ? (
        <BoardState query={query} />
      ) : (
        <div className="mt-6">
          <SearchBox
            label={`Search completed ${tab}`}
            placeholder={group ? "Title, subject or teacher" : "Title, subject, mentor or school"}
            value={search}
            onChange={setSearch}
          />
          {(tab === "quizzes" ? shownQuizzes : shownClasses).length ? (
            <ul className="mt-6 max-w-3xl divide-y border-y">
              {tab === "quizzes"
                ? shownQuizzes.map((item) => <QuizRow key={item.id} item={item} />)
                : shownClasses.map((item) => <ClassRow key={item.id} item={item} now={now} />)}
            </ul>
          ) : (
            <p className="mt-6 text-lg">
              {search ? "Nothing matches." : `No ${tab} are over yet.`}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function QuizRow({ item }: { item: BoardQuiz }) {
  const facts = [
    ["Took part", `${item.took_part} of ${item.invited} invited`],
    ["Handed in", `${item.submitted}`],
    ["Average score", item.average === null ? "No scores" : `${item.average}%`],
  ];
  return (
    <li className="grid gap-3 py-6">
      <p className="break-words text-lg font-bold">{item.title}</p>
      <div className="grid gap-1">
        <p className="break-words">Created by {hostLine(item)}</p>
        <p>
          Opened {wat(item.opens_at)}, closed {wat(item.closes_at)}
        </p>
        <p>
          {item.subject}, {plural(item.questions, "question")}, {lasts(item.minutes)}
        </p>
      </div>
      <dl className="flex flex-wrap gap-x-10 gap-y-3 rounded-2xl bg-tint px-5 py-4">
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd className="font-display text-xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      {item.open === false ? null : (
        <Link
          to="/live-quizzes/$id"
          params={{ id: item.id }}
          aria-label={`Open the results of ${item.title}`}
          className={buttonClass("outline", "min-h-11 justify-self-start")}
        >
          Open the results
        </Link>
      )}
    </li>
  );
}
