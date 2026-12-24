import { useNavigate } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { useState } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAccount } from "@/lib/account/use-account";
import { isBehind, useMyStudents, usePlans } from "@/lib/account/mentor-plans";
import { useSessionUser } from "@/lib/account/session";
import { call, isHost, useLive, useLiveLists } from "@/lib/live/api";
import type { Notice } from "@/lib/live/types";
import { classPhase, reminders, useNow, wat } from "@/lib/live/time";
import { endsWhen, weekEnding } from "@/lib/study/plan";
import { useStudy } from "@/lib/study/store";
import { cn } from "@/lib/utils";

type Item = { id: string; text: string; href: string | null; at?: string };

/** Reminders are worked out on the page, so the ones someone opens or clears are remembered on this device. */
const KEY = "unlockjamb:cleared-reminders";
const readCleared = (user: string): string[] => {
  try {
    const found: unknown = JSON.parse(window.localStorage.getItem(`${KEY}:${user}`) ?? "[]");
    return Array.isArray(found) ? found.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
};

/** Study plan reminders: the student’s own, or a mentor’s students who are behind. */
function useStudyReminders(): Item[] {
  const account = useAccount();
  const student = account.status === "student" && !account.suspended;
  const mentor =
    (account.status === "mentor" || account.status === "school" || account.status === "new") &&
    !account.suspended
      ? account.mentor
      : null;
  const plan = useStudy()?.plan;
  const id = mentor?.status === "approved" ? mentor.user_id : "";
  const behind = (usePlans(id, id !== "").data ?? []).filter(isBehind);
  const students = useMyStudents(id, id !== "" && behind.length > 0).data ?? [];
  if (student && plan) {
    const ending = weekEnding(plan, new Date());
    if (!ending) return [];
    const { week, left, daysLeft } = ending;
    return [
      {
        id: `week-${plan.startDate}-${week}-${daysLeft}`,
        text: `Week ${week} of your study plan ends ${endsWhen(daysLeft)}. You have ${left} ${left === 1 ? "session" : "sessions"} left.${week < plan.weeks ? ` Anything you do not finish moves to week ${week + 1}.` : ""}`,
        href: "/study-plan",
      },
    ];
  }
  return behind.flatMap((plan) => {
    const student = students.find(({ user_id }) => user_id === plan.student_id);
    if (!student) return [];
    const { week, week_done, week_total, days_left = 0 } = plan;
    return [
      {
        id: `behind-${student.user_id}-${week}-${days_left}`,
        text: `${student.preferred_name} has ${week_total - week_done} of ${week_total} sessions left in week ${week}, which ends ${endsWhen(days_left)}.`,
        href: "/dashboard?section=plans",
      },
    ];
  });
}

/** The bell at the top of every page, for anyone who is logged in. Nothing is sent anywhere else. */
export function Notifications() {
  return useSessionUser() ? <TheBell /> : null;
}

function TheBell() {
  const user = useSessionUser()?.id ?? "";
  const navigate = useNavigate();
  const lists = useLiveLists();
  const now = useNow();
  const known =
    lists.role !== "loading" && lists.role !== "unreachable" && lists.role !== "visitor";
  const query = useLive<Notice[]>(
    "list_notices",
    {},
    { who: lists.who, enabled: known, often: true },
  );
  const study = useStudyReminders();
  const [cleared, setCleared] = useState(() => readCleared(user));
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const due: Item[] =
    lists.role === "student" && lists.status === "ready"
      ? reminders(lists.classes, lists.quizzes, now).map(({ id, text, to, item }) => ({
          id,
          text,
          href: `/${to === "class" ? "live-classes" : "live-quizzes"}/${item}`,
        }))
      : [];
  // Nobody can join a class without its link, so whoever runs it hears a day before.
  const links: Item[] = isHost(lists.role)
    ? lists.classes
        .filter(
          (item) =>
            item.mine &&
            item.has_link === false &&
            !item.cancelled &&
            classPhase(item, now) !== "over" &&
            new Date(item.starts_at).getTime() - now < 24 * 60 * 60_000,
        )
        .map((item) => ({
          id: `link-${item.id}`,
          text: `${item.title} has no Google Meet or Zoom link yet. It starts ${wat(item.starts_at)}.`,
          href: `/live-classes/${item.id}`,
        }))
    : [];
  const isNew = ({ id }: { id: string }) => !cleared.includes(id);
  const soon = [...links, ...due, ...study].filter(isNew);
  const items: Item[] = [
    ...soon,
    ...(known ? (query.data ?? []) : []).filter(isNew).map(({ id, body, link, created_at }) => ({
      id,
      text: body,
      href: link,
      at: created_at,
    })),
  ];

  const remember = (ids: string[]) => {
    const next = [...cleared, ...ids].slice(-100);
    setCleared(next);
    try {
      window.localStorage.setItem(`${KEY}:${user}`, JSON.stringify(next));
    } catch {
      // They come back on the next page.
    }
  };

  /** Opening one takes it off the list and the count at once. News is marked as read on the account too. */
  const read = ({ id, at }: Item) => {
    remember([id]);
    if (at)
      void call("read_notice", { p_id: id }).then(
        () => query.refetch(),
        // It stays cleared on this device.
        () => undefined,
      );
  };

  const clear = async () => {
    setBusy(true);
    setError("");
    remember(soon.map(({ id }) => id));
    try {
      if (query.data?.length) {
        await call("read_notices");
        await query.refetch();
      }
    } catch {
      setError("We could not clear them. Try again.");
    }
    setBusy(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className="relative inline-flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-secondary"
        aria-label={items.length ? `Notifications: ${items.length} new` : "Notifications"}
      >
        <Bell className="size-6" aria-hidden="true" />
        {items.length ? (
          <span
            aria-hidden="true"
            className="absolute right-0 top-0 grid h-5 min-w-5 place-content-center rounded-full bg-cta px-1 text-xs font-bold text-cta-foreground"
          >
            {items.length > 9 ? "9+" : items.length}
          </span>
        ) : null}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={12}
        aria-label="Notifications"
        className="w-[min(24rem,calc(100vw-1.5rem))] rounded-2xl p-0 text-base print:hidden"
      >
        <div className="flex min-h-14 items-center justify-between gap-3 border-b px-4 py-2">
          <h2 className="text-lg font-bold">Notifications</h2>
          {items.length ? (
            <button
              type="button"
              disabled={busy}
              className="min-h-11 rounded-full px-3 font-semibold text-primary hover:bg-secondary disabled:opacity-60"
              onClick={() => void clear()}
            >
              Clear all
            </button>
          ) : null}
        </div>
        {error ? (
          <p role="alert" className="px-4 pt-3 font-semibold text-destructive">
            {error}
          </p>
        ) : null}
        {items.length ? (
          <ul className="max-h-[min(26rem,60dvh)] divide-y overflow-y-auto">
            {items.map((item) => {
              const { id, text, href, at } = item;
              const body = (
                <>
                  <span className="block break-words">{text}</span>
                  {at ? (
                    <span className="mt-1 block text-sm text-muted-foreground">{wat(at)}</span>
                  ) : null}
                </>
              );
              return (
                <li key={id}>
                  {href ? (
                    <a
                      href={href}
                      className={cn(
                        "block px-4 py-3 hover:bg-secondary",
                        at ? "" : "font-semibold",
                      )}
                      onClick={(event) => {
                        event.preventDefault();
                        read(item);
                        setOpen(false);
                        void navigate({ href });
                      }}
                    >
                      {body}
                    </a>
                  ) : (
                    <button
                      type="button"
                      className="block w-full px-4 py-3 text-left hover:bg-secondary"
                      onClick={() => read(item)}
                    >
                      {body}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-4 py-6 text-muted-foreground">
            {query.isError ? "We could not load your notifications." : "Nothing new."}
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}
