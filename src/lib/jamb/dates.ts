import { differenceInCalendarDays, format, parseISO } from "date-fns";

/**
 * JAMB dates. Change them here when JAMB announces something new, and update "checked".
 * Never add an estimated date: leave start as null and it shows as "Not yet announced".
 */
export type KeyDate = {
  id: string;
  title: string;
  start: string | null;
  /** The last day, if it lasts longer than one. */
  end: string | null;
  note: string;
};

export const datesSource = {
  name: "JAMB news page, 30 November 2026",
  url: "https://www.jamb.gov.ng/News",
  checked: "2026-12-22",
} as const;

export const keyDates: readonly KeyDate[] = [
  {
    id: "register",
    title: "UTME registration",
    start: "2026-12-07",
    end: "2027-01-17",
    note: "Register at a JAMB-approved centre.",
  },
  {
    id: "mock-choice",
    title: "Last day to choose the mock exam",
    start: "2026-12-20",
    end: null,
    note: "Only students who chose the mock when they registered can take it.",
  },
  {
    id: "epin",
    title: "Last day to buy the registration ePIN",
    start: "2027-01-15",
    end: null,
    note: "This is two days before registration closes, so do not leave it until the end.",
  },
  {
    id: "mock",
    title: "Mock exam",
    start: "2027-02-20",
    end: null,
    note: "Optional. It is good practice for the real thing.",
  },
  {
    id: "exam",
    title: "Main exam (UTME)",
    start: "2027-03-15",
    end: "2027-03-25",
    note: "You sit it on one of these days. Your own date, time and centre are on your exam slip.",
  },
  {
    id: "results",
    title: "Results",
    start: null,
    end: null,
    note: "JAMB announces this after the exam.",
  },
];

const day = (iso: string) => format(parseISO(iso), "d MMMM yyyy");

export function dateText({ start, end }: KeyDate) {
  if (!start) return "Not yet announced";
  return end ? `${day(start)} to ${day(end)}` : day(start);
}

const inDays = (count: number) =>
  count === 0 ? "today" : count === 1 ? "tomorrow" : `in ${count} days`;

/** A countdown in plain words, or null when there is no date. */
export function countdown({ start, end }: KeyDate, today: Date) {
  if (!start) return null;
  const toStart = differenceInCalendarDays(parseISO(start), today);
  if (toStart > 0)
    return end
      ? `Starts ${inDays(toStart)}`
      : inDays(toStart).replace(/^i/, "I").replace(/^t/, "T");
  const toEnd = differenceInCalendarDays(parseISO(end ?? start), today);
  if (toEnd < 0) return "Finished";
  return end ? `Open now. Ends ${inDays(toEnd)}` : "Today";
}

/** Dates to show in the study plan calendar, by day. */
export function datesOn(iso: string) {
  return keyDates.filter(({ start, end }) =>
    start === null ? false : end ? iso === start || iso === end : iso === start,
  );
}
