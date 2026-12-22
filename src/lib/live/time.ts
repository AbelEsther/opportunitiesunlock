import { useEffect, useState } from "react";

import type { LiveClass, LiveQuiz } from "./types";

/** Every time on these pages is Nigerian time, wherever the student or host is. */
const ZONE = "Africa/Lagos";
const MINUTE = 60_000;
/** Nigeria is one hour ahead of UTC all year. */
const OFFSET = 60 * MINUTE;

const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, ...options });
const day = format({ weekday: "long", day: "numeric", month: "long" });
const shortDay = format({ weekday: "short", day: "numeric", month: "short" });
const clock = format({ hour: "numeric", minute: "2-digit", hour12: true });
const parts = format({ day: "numeric", month: "short" });

const date = (iso: string | number) => new Date(iso);

export const watDay = (iso: string) => day.format(date(iso));
export const watClock = (iso: string | number) => clock.format(date(iso)).replace(/^0:/, "12:");
/** For example "Fri 25 Dec, 7:00 pm". */
export const wat = (iso: string) =>
  `${shortDay.format(date(iso)).replace(",", "")}, ${watClock(iso)}`;
export const watParts = (iso: string) => {
  const [number = "", month = ""] = parts.format(date(iso)).split(" ");
  return { number, month };
};
/** The day in Nigeria, as 2026-12-25, to match the study plan. */
export const watDate = (iso: string) =>
  new Date(date(iso).getTime() + OFFSET).toISOString().slice(0, 10);

/** To and from a date and time box. What the host types is always Nigerian time. */
export const toBox = (iso: string | number) =>
  new Date(date(iso).getTime() + OFFSET).toISOString().slice(0, 16);
export const fromBox = (value: string) => new Date(`${value}:00+01:00`).toISOString();

export const lasts = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const text = [
    hours ? `${hours} ${hours === 1 ? "hour" : "hours"}` : "",
    rest ? `${rest} minutes` : "",
  ];
  return text.filter(Boolean).join(" ");
};

export const endOf = ({ starts_at, minutes }: Pick<LiveClass, "starts_at" | "minutes">) =>
  date(starts_at).getTime() + minutes * MINUTE;

export type ClassPhase = "later" | "open" | "live" | "over";

/** "open" is the ten minutes before a class, when students can already join. */
export function classPhase(item: Pick<LiveClass, "starts_at" | "minutes">, now: number) {
  const start = date(item.starts_at).getTime();
  const phase: ClassPhase =
    now >= endOf(item)
      ? "over"
      : now >= start
        ? "live"
        : now >= start - 10 * MINUTE
          ? "open"
          : "later";
  return phase;
}

export type QuizPhase = "later" | "open" | "closed";

export const quizPhase = (
  item: Pick<LiveQuiz, "opens_at" | "closes_at">,
  now: number,
): QuizPhase =>
  now >= date(item.closes_at).getTime()
    ? "closed"
    : now >= date(item.opens_at).getTime()
      ? "open"
      : "later";

/** The time now, checked again every few seconds so buttons appear when they should. */
export function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 10_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

export type Reminder = { id: string; text: string; to: "class" | "quiz"; item: string };

/**
 * Reminders the student sees when they open the site. Nothing here is sent to them.
 * Classes: from one day before. Quizzes: from one hour before they open, and once results are out.
 */
export function reminders(
  classes: readonly LiveClass[],
  quizzes: readonly LiveQuiz[],
  now: number,
): Reminder[] {
  const list: Reminder[] = [];
  for (const item of classes) {
    if (item.cancelled || item.mine) continue;
    const wait = date(item.starts_at).getTime() - now;
    const phase = classPhase(item, now);
    if (phase === "over" || wait > 24 * 60 * MINUTE) continue;
    const soon = Math.max(1, Math.round(wait / MINUTE));
    list.push({
      id: item.id,
      item: item.id,
      to: "class",
      text:
        phase === "live"
          ? `${item.title} is on now.`
          : wait <= 15 * MINUTE
            ? `${item.title} starts in ${soon} ${soon === 1 ? "minute" : "minutes"}.`
            : `${item.title} is ${watDate(item.starts_at) === watDate(new Date(now).toISOString()) ? "today" : "tomorrow"} at ${watClock(item.starts_at)}.`,
    });
  }
  for (const item of quizzes) {
    if (item.status !== "published" || item.mine) continue;
    const phase = quizPhase(item, now);
    const closed = now - date(item.closes_at).getTime();
    const text =
      phase === "open" && !item.finished
        ? `The quiz “${item.title}” is open until ${wat(item.closes_at)}.`
        : phase === "later" && date(item.opens_at).getTime() - now <= 60 * MINUTE
          ? `The quiz “${item.title}” opens at ${watClock(item.opens_at)}.`
          : phase === "closed" && item.started && closed < 2 * 24 * 60 * MINUTE
            ? `Your result for “${item.title}” is ready.`
            : null;
    if (text) list.push({ id: item.id, item: item.id, to: "quiz", text });
  }
  return list;
}

const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");
const safe = (text: string) => text.replace(/([\\;,])/g, "\\$1").replace(/\s*\n\s*/g, "\\n");

/** A calendar file, so the student's own phone reminds them a day and 15 minutes before. */
export function calendarFile(item: LiveClass, address: string) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//UnlockJAMB//Live classes//EN",
    "BEGIN:VEVENT",
    `UID:${item.id}@unlockjamb`,
    `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(date(item.starts_at).getTime())}`,
    `DTEND:${stamp(endOf(item))}`,
    `SUMMARY:${safe(item.title)}`,
    `DESCRIPTION:${safe(`${item.subject}: ${item.topic}. Log in and join from ${address}`)}`,
    `URL:${address}`,
    ...["-P1D", "-PT15M"].flatMap((trigger) => [
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${safe(item.title)}`,
      `TRIGGER:${trigger}`,
      "END:VALARM",
    ]),
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
