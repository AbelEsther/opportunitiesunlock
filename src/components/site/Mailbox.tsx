import { useNavigate, useSearch } from "@tanstack/react-router";
import { ArrowLeft, MessagesSquare, Search } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

import { watClock, watDate, watParts } from "@/lib/live/time";
import { cn } from "@/lib/utils";

import { buttonClass } from "./buttons";

/** One line in the list. */
export type MailItem = {
  id: string;
  name: string;
  /** Under the name, for example "Student, Bright Future College". */
  about?: string;
  preview: string | null;
  at: string;
  unread?: number;
  /** A small word beside the name, for example "Read first". */
  flag?: { text: string; tone: "alert" | "plain" };
};

const PAGE = 30;

/** Today’s messages show the time. Older ones show the day. */
const shortTime = (at: string) => {
  const now = new Date().toISOString();
  if (watDate(at) === watDate(now)) return watClock(at);
  const { number, month } = watParts(at);
  const year = watDate(at).slice(0, 4);
  return `${number} ${month}${year === watDate(now).slice(0, 4) ? "" : ` ${year}`}`;
};

/** The open message is in the address, so the phone’s back button goes back to the list. */
export function useOpenMail(): [string | null, (id: string | null) => void] {
  const { open } = useSearch({ strict: false }) as { open?: unknown };
  const navigate = useNavigate();
  return [
    typeof open === "string" ? open : null,
    (id) =>
      void navigate({
        to: ".",
        search: ((old: Record<string, unknown>) => {
          const { open: _, ...rest } = old;
          return id ? { ...rest, open: id } : rest;
        }) as never,
        resetScroll: false,
      }),
  ];
}
/** For `validateSearch`: a message id, or the name of a form. */
export const openIn = (value: unknown) =>
  typeof value === "string" && /^[\w-]{1,40}$/.test(value) ? value : undefined;

/**
 * The list is on the left, and what is open is beside it. Where there is no room for both, such as on
 * a phone, one shows at a time.
 */
export function Mailbox({
  label,
  items,
  open,
  onOpen,
  search,
  actions,
  filters,
  empty,
  placeholder = "Choose a message to read it here.",
  children,
}: {
  label: string;
  items: readonly MailItem[];
  open: string | null;
  onOpen: (id: string) => void;
  search: { label: string; value: string; onChange: (value: string) => void };
  actions?: ReactNode;
  filters?: ReactNode;
  empty: string;
  placeholder?: string;
  /** What is open, or nothing. */
  children: ReactNode;
}) {
  const [count, setCount] = useState(PAGE);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const before = useRef(open);
  const shown = items.slice(0, count);

  useEffect(() => {
    const last = before.current;
    before.current = open;
    if (last === open) return;
    // Side by side, the person stays where they are in the list.
    if (open && list.current?.offsetParent === null) {
      // Not scrollIntoView: the site keeps room above for a header, and that would push the reply box off the screen.
      const top = box.current?.getBoundingClientRect().top;
      if (top !== undefined) window.scrollBy({ top: top - 8 });
      pane.current?.focus({ preventScroll: true });
    } else if (!open && last) {
      const row = list.current?.querySelector<HTMLElement>(`[data-mail="${CSS.escape(last)}"]`);
      row?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: "nearest" });
    }
  }, [open]);

  return (
    <div className="@container">
      <div
        ref={box}
        className="flex h-[calc(100dvh-5.5rem)] max-h-[52rem] min-h-[30rem] overflow-hidden rounded-3xl border bg-background shadow-lift @3xl:h-[calc(100dvh-7rem)]"
      >
        <div
          ref={list}
          className={cn(
            "min-h-0 w-full flex-col @3xl:flex @3xl:w-80 @3xl:shrink-0 @3xl:border-r @5xl:w-96",
            children ? "hidden" : "flex",
          )}
        >
          <div className="grid shrink-0 gap-3 border-b p-3">
            {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
            <label className="relative block">
              <span className="sr-only">{search.label}</span>
              <Search
                className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                className="min-h-11 w-full rounded-full border bg-tint pl-12 pr-4"
                placeholder={search.label}
                value={search.value}
                onChange={(event) => search.onChange(event.target.value)}
              />
            </label>
            {filters}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {shown.length ? (
              <ul aria-label={label}>
                {shown.map((item) => (
                  <Row
                    key={item.id}
                    item={item}
                    open={item.id === open}
                    onOpen={() => onOpen(item.id)}
                  />
                ))}
              </ul>
            ) : (
              <p className="px-6 py-12 text-center text-muted-foreground">
                {search.value.trim() ? "Nothing matches." : empty}
              </p>
            )}
            {items.length > count ? (
              <button
                type="button"
                className="min-h-12 w-full font-semibold text-primary hover:bg-tint"
                onClick={() => setCount(count + PAGE)}
              >
                Show more ({items.length - count})
              </button>
            ) : null}
          </div>
        </div>
        <div
          ref={pane}
          tabIndex={-1}
          className={cn(
            "min-h-0 min-w-0 flex-1 flex-col outline-none @3xl:flex",
            children ? "flex" : "hidden",
          )}
        >
          {children || (
            <div className="grid flex-1 place-content-center justify-items-center gap-4 bg-tint/60 p-8 text-center text-muted-foreground">
              <span className="grid size-20 place-content-center rounded-full bg-tint-strong text-foreground">
                <MessagesSquare className="size-9" aria-hidden="true" />
              </span>
              <p className="max-w-60 text-lg">{placeholder}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ item, open, onOpen }: { item: MailItem; open: boolean; onOpen: () => void }) {
  const unread = item.unread ?? 0;
  return (
    <li className="border-b last:border-0">
      <button
        type="button"
        data-mail={item.id}
        aria-current={open ? "true" : undefined}
        className={cn(
          "flex w-full items-start gap-3 border-l-4 px-3 py-3 text-left -outline-offset-2",
          open ? "border-l-primary bg-secondary" : "border-l-transparent hover:bg-tint",
        )}
        onClick={onOpen}
      >
        <Face name={item.name} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className={cn("truncate", unread ? "font-bold" : "font-semibold")}>
              {item.name}
            </span>
            <span
              className={cn(
                "shrink-0 text-sm",
                unread ? "font-bold text-primary" : "text-muted-foreground",
              )}
            >
              {shortTime(item.at)}
            </span>
          </span>
          {item.about ? (
            <span className="block truncate text-sm text-muted-foreground">{item.about}</span>
          ) : null}
          <span className="mt-0.5 flex items-center gap-2">
            <span
              className={cn(
                "min-w-0 flex-1 truncate text-[0.9375rem]",
                unread ? "font-semibold" : "text-muted-foreground",
              )}
            >
              {item.preview}
            </span>
            {item.flag ? <Flag {...item.flag} /> : null}
            {unread ? (
              <span className="shrink-0 rounded-full bg-cta px-2 text-sm font-bold text-cta-foreground">
                {unread}
                <span className="sr-only"> new</span>
              </span>
            ) : null}
          </span>
        </span>
      </button>
    </li>
  );
}

export function Flag({ text, tone }: { text: string; tone: "alert" | "plain" }) {
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        tone === "alert" ? "bg-destructive text-destructive-foreground" : "bg-tint-strong",
      )}
    >
      {text}
    </span>
  );
}

const faces = ["bg-tint-strong", "bg-cta/30", "bg-sky/30", "bg-primary/20"];
/** The first letters of a name. */
function Face({ name }: { name: string }) {
  const words = name
    .replace(/\(.*?\)/g, "")
    .split(/\s+/)
    .filter((word) => /^\p{L}/u.test(word));
  const letters = [words[0], words.length > 1 ? words.at(-1) : undefined]
    .map((word) => word?.[0] ?? "")
    .join("");
  const sum = [...name].reduce((total, letter) => total + letter.charCodeAt(0), 0);
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-11 shrink-0 place-content-center rounded-full font-bold uppercase",
        faces[sum % faces.length],
      )}
    >
      {letters || "?"}
    </span>
  );
}

/** The top of what is open: who it is, and what can be done. */
export function PaneHead({
  name,
  about,
  actions,
  onBack,
}: {
  name: string;
  about?: ReactNode;
  actions?: ReactNode;
  onBack: () => void;
}) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b px-3 py-3 @3xl:px-5">
      <button
        type="button"
        aria-label="Back to the list"
        className="-mr-1 grid size-11 shrink-0 place-content-center rounded-full hover:bg-secondary @3xl:hidden"
        onClick={onBack}
      >
        <ArrowLeft className="size-6" aria-hidden="true" />
      </button>
      <Face name={name} />
      <div className="min-w-0 flex-1 basis-40 @3xl:basis-56">
        <h3 className="break-words text-xl font-bold leading-tight">{name}</h3>
        {about ? <p className="break-words text-sm text-muted-foreground">{about}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

/** The top of a form. */
export function PlainHead({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="flex shrink-0 items-center gap-2 border-b px-3 py-3 @3xl:px-6">
      <button
        type="button"
        aria-label="Back to the list"
        className="grid size-11 shrink-0 place-content-center rounded-full hover:bg-secondary @3xl:hidden"
        onClick={onBack}
      >
        <ArrowLeft className="size-6" aria-hidden="true" />
      </button>
      <h3 className="flex min-h-11 items-center text-xl font-bold">{title}</h3>
    </div>
  );
}

/** The part that scrolls. It opens at the newest message, and moves down when one arrives. */
export function PaneBody({
  last,
  label = "Messages in this conversation",
  children,
}: {
  last?: string | number;
  label?: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (last !== undefined && box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [last]);
  return (
    <div
      ref={box}
      tabIndex={0}
      role="region"
      aria-label={label}
      className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-tint/60 p-4 -outline-offset-2 @3xl:p-5"
    >
      {children}
    </div>
  );
}

export const smallButton = (variant: "cta" | "outline" = "outline", extra?: string) =>
  buttonClass(variant, cn("min-h-11 px-3 text-[0.9375rem] sm:px-4", extra));

/** Always at the bottom, so nobody has to look for where to write. */
export function Composer({
  label,
  note,
  send = "Send",
  busy,
  error,
  maxLength,
  value,
  onChange,
  onSend,
}: {
  label: string;
  note?: ReactNode;
  send?: string;
  busy: boolean;
  error: string;
  maxLength: number;
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
}) {
  return (
    <form
      className="grid shrink-0 gap-2 border-t p-3 @3xl:px-5 @3xl:py-4"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        onSend();
      }}
    >
      {error ? (
        <p role="alert" className="font-semibold text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex items-end gap-2">
        <textarea
          aria-label={label}
          placeholder={label}
          rows={2}
          maxLength={maxLength}
          className="field-sizing-content max-h-40 min-h-12 w-full min-w-0 flex-1 resize-none rounded-2xl border-2 border-input bg-background px-4 py-2.5"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="submit"
          disabled={busy}
          className={smallButton("cta", "shrink-0 px-5 disabled:opacity-60")}
        >
          {busy ? "Sending…" : send}
        </button>
      </div>
      {note ? <p className="text-sm text-muted-foreground">{note}</p> : null}
    </form>
  );
}
