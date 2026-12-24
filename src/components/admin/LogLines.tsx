import { useInfiniteQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { isMissing } from "@/lib/live/api";
import { lineText, whoDid } from "@/lib/account/log";
import type { LogLine } from "@/lib/account/security";
import { wat } from "@/lib/live/time";

import { matches, SearchBox } from "./SearchBox";

/** Lines of the activity log, newest first, 100 at a time. */
export function LogLines({
  name,
  read,
  filter,
}: {
  name: readonly string[];
  read: (before: number | null) => Promise<LogLine[]>;
  filter?: ReactNode;
}) {
  const [search, setSearch] = useState("");
  const query = useInfiniteQuery({
    queryKey: [...name],
    retry: false,
    initialPageParam: null as number | null,
    queryFn: ({ pageParam }) => read(pageParam),
    getNextPageParam: (page) => (page.length === 100 ? (page.at(-1)?.id ?? null) : null),
  });
  if (query.isError)
    return (
      <p className="text-lg">
        {isMissing(query.error)
          ? "This is not switched on yet. Ask Lovable to apply docs/database/assign-and-logs.sql."
          : "We could not load the log. Check your connection."}
      </p>
    );
  if (!query.data) return <Loading />;
  const lines = query.data.pages
    .flat()
    .filter((line) => matches(search, [lineText(line), whoDid(line)]));
  return (
    <>
      <div className="flex flex-wrap items-end gap-4">
        <SearchBox
          label="Search the lines shown"
          placeholder="Words, number or email"
          value={search}
          onChange={setSearch}
        />
        {filter}
      </div>
      {lines.length ? (
        <ol className="mt-6 max-w-3xl divide-y border-y" aria-label="Activity">
          {lines.map((line) => (
            <li key={line.id} className="py-3">
              <p className="break-words">{lineText(line)}</p>
              <p className="break-words text-sm text-muted-foreground">
                {wat(line.at)}, {whoDid(line)}
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-6 text-lg">Nothing here.</p>
      )}
      {query.hasNextPage ? (
        <button
          type="button"
          disabled={query.isFetchingNextPage}
          className={buttonClass("outline", "mt-6")}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? "Loading…" : "Show older"}
        </button>
      ) : null}
    </>
  );
}
