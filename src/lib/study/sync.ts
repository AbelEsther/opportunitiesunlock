import { useSyncExternalStore } from "react";

import { supabase } from "@/integrations/supabase/client";
import { viewing } from "@/lib/account/view-as";
import type { Json } from "@/integrations/supabase/types";

import { allResults } from "./archive";
import { hasWork, mergeWork, savedParts, type SavedWork } from "./merge";
import {
  currentOwner,
  currentWork,
  deleteStudy,
  empty,
  removeVisitorWork,
  replaceWork,
  subscribe,
  switchOwner,
  updateStudy,
  visitorWork,
} from "./store";
import type { Result } from "./session";

/**
 * Saves a logged-in student's work to their account. The copy on the device always comes first, so
 * everything works without internet, and this catches up when it can.
 */
export type SyncStatus =
  /** Not a student, or not logged in: work stays on this device. */
  | "device"
  | "saving"
  | "saved"
  /** No connection, or the save failed. It tries again by itself. */
  | "waiting"
  /** The database part has not been added yet. */
  | "off";

type Meta = { version: number; saved: string | undefined; sent: string[] };
type Failure = { message: string; code?: string };
/** These functions are in docs/database/study-progress.sql, not yet in the generated types. */
const database = supabase as unknown as {
  rpc: (
    name: string,
    args?: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: Failure | null }>;
};

const metaKey = (id: string) => `opportunities-unlock-study-sync:${id}`;
const readMeta = (id: string): Meta => {
  try {
    const meta = JSON.parse(window.localStorage.getItem(metaKey(id)) ?? "null") as Meta | null;
    if (meta) return meta;
  } catch {
    // Starts again below. The account's copy is joined with this one, so nothing is lost.
  }
  return { version: 0, saved: undefined, sent: [] };
};
const writeMeta = (id: string, meta: Meta) => {
  try {
    window.localStorage.setItem(metaKey(id), JSON.stringify(meta));
  } catch {
    // The next save finds the account's copy newer, and joins the two.
  }
};

let status: SyncStatus = "device";
const watchers = new Set<() => void>();
const setStatus = (next: SyncStatus) => {
  if (status === next) return;
  status = next;
  watchers.forEach((watcher) => watcher());
};
export const useSyncStatus = () =>
  useSyncExternalStore(
    (watcher) => {
      watchers.add(watcher);
      return () => watchers.delete(watcher);
    },
    // The Super Admin who is viewing reads the same words as a student.
    () => (viewing() ? "saved" : status),
    () => "device" as const,
  );

const same = (id: string) => currentOwner() === id;

export async function call<T>(name: string, args?: Record<string, unknown>) {
  const { data, error } = await database.rpc(name, args);
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return data as T;
}

/** Results also go one by one into a table that the student's mentor can read. */
async function sendResults(id: string) {
  // Also the quizzes of earlier plans: one may have been put away before it was sent.
  if (allResults(currentWork()).some((result) => !result.id)) {
    const name = (result: Result) => (result.id ? result : { ...result, id: crypto.randomUUID() });
    updateStudy((old) => ({
      ...old,
      results: old.results.map(name),
      past: old.past.map((item) =>
        item.quizzes.every(({ id }) => id) ? item : { ...item, quizzes: item.quizzes.map(name) },
      ),
    }));
  }
  const meta = readMeta(id);
  const sent = new Set(meta.sent);
  const fresh = allResults(currentWork()).filter(
    (result) => result.id && !sent.has(result.id) && result.total > 0,
  );
  if (!fresh.length) return;
  const { error } = await supabase.from("study_results").upsert(
    fresh.map((result) => ({
      id: result.id!,
      student_id: id,
      kind: result.kind,
      week: result.week,
      subjects: result.subjects.slice(0, 10),
      topics: result.topics as unknown as NonNullable<Json>,
      right: result.right,
      total: result.total,
      taken_at: result.date,
    })),
    { onConflict: "id", ignoreDuplicates: true },
  );
  if (error) throw error;
  writeMeta(id, {
    ...readMeta(id),
    sent: [...meta.sent, ...fresh.map((result) => result.id!)].slice(-600),
  });
}

/** Brings in the account's copy if it is newer, and joins it with changes made here. */
async function pull(id: string) {
  const remote = await call<{ version: number; data: SavedWork | null }>("load_progress");
  if (!same(id)) return;
  const meta = readMeta(id);
  if (remote.version === meta.version) return;
  const here = savedParts(currentWork());
  const there: SavedWork = { ...savedParts(empty), ...(remote.data ?? {}) };
  // A phone still on an older version of the site saves no earlier plans. Then the ones here go back in.
  const lost = here.past.length > 0 && remote.data?.version === 1 && !("past" in remote.data);
  const unsaved = lost || (here.changedAt !== undefined && here.changedAt !== meta.saved);
  if (!unsaved) replaceWork(there);
  else {
    // The latest change decides things such as which plan to follow.
    const newer = (here.changedAt ?? "") >= (there.changedAt ?? "");
    const joined = newer || !hasWork(there) ? mergeWork(here, there) : mergeWork(there, here);
    replaceWork({ ...joined, changedAt: new Date().toISOString() });
  }
  writeMeta(id, {
    ...meta,
    version: remote.version,
    saved: unsaved ? undefined : there.changedAt,
  });
}

async function push(id: string) {
  for (let tries = 0; tries < 3; tries += 1) {
    const work = savedParts(currentWork());
    const meta = readMeta(id);
    if (work.changedAt === undefined || work.changedAt === meta.saved) return;
    try {
      const version = await call<number>("save_progress", {
        p_data: work,
        p_version: meta.version,
      });
      writeMeta(id, { ...readMeta(id), version, saved: work.changedAt });
      return;
    } catch (error) {
      // Another phone saved first: take its copy, join the two and try again.
      if (!(error instanceof Error) || !error.message.includes("PROGRESS_CHANGED")) throw error;
      await pull(id);
      if (!same(id)) return;
    }
  }
}

let running: Promise<void> | null = null;
let timer: number | undefined;
let active: string | null = null;

/** One save at a time. Another that is asked for meanwhile runs after it. */
export function syncNow(first = false): Promise<void> {
  const id = active;
  if (!id) return Promise.resolve();
  window.clearTimeout(timer);
  timer = undefined;
  const before = running ?? Promise.resolve();
  const work = before.then(async () => {
    if (active !== id || !same(id)) return;
    setStatus("saving");
    try {
      // First, so that nothing at all is sent until the database can also delete it again.
      if (first) await pull(id);
      await sendResults(id);
      await push(id);
      if (active === id) setStatus("saved");
    } catch (error) {
      if (active !== id) return;
      setStatus((error as Failure | null)?.code === "PGRST202" ? "off" : "waiting");
    }
  });
  running = work;
  void work.then(() => {
    if (running === work) running = null;
  });
  return work;
}

/** Starts saving for this student. Returns a function that stops it. */
export function startSync(id: string) {
  switchOwner(id);
  active = id;
  let pulled = false;
  void syncNow(true).then(() => {
    pulled = status === "saved";
  });

  let last = currentWork();
  const later = (delay: number) => {
    if (timer !== undefined) return;
    timer = window.setTimeout(() => void syncNow(!pulled), delay);
  };
  const stopWatching = subscribe(() => {
    const now = currentWork();
    if (!same(id) || now.changedAt === last.changedAt) return;
    // A test saves every answer and the clock. Sending each one would cost the student data.
    const onlyTest =
      now.plan === last.plan && now.results === last.results && now.setup === last.setup;
    last = now;
    if (!onlyTest) window.clearTimeout(timer);
    if (!onlyTest) timer = undefined;
    later(onlyTest ? 180_000 : 1500);
  });
  let hiddenAt = 0;
  const onVisible = () => {
    if (document.hidden) {
      hiddenAt = Date.now();
      if (currentWork().changedAt !== readMeta(id).saved) void syncNow();
    } else if (Date.now() - hiddenAt > 5 * 60_000) void syncNow(true);
  };
  const onOnline = () => void syncNow(true);
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("online", onOnline);
  const again = window.setInterval(() => {
    if (status === "waiting" && navigator.onLine) void syncNow(true);
  }, 60_000);

  return () => {
    stopWatching();
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("online", onOnline);
    window.clearInterval(again);
    window.clearTimeout(timer);
    timer = undefined;
    active = null;
    setStatus("device");
  };
}

/** Saves the last changes before logging out, but does not keep the student waiting. */
export const finishSync = () =>
  Promise.race([syncNow(), new Promise<void>((done) => window.setTimeout(done, 5000))]);

const declined = (id: string) => `opportunities-unlock-study-not-mine:${id}`;

/** Work done on this device before logging in, if the student has not said whose it is. */
export function unclaimedWork() {
  const id = currentOwner();
  if (!id) return null;
  const work = visitorWork();
  if (!hasWork(work)) return null;
  try {
    if (window.localStorage.getItem(declined(id)) === work.changedAt) return null;
  } catch {
    return null;
  }
  return work;
}

/** Adds that work to the student's own. A plan they already follow stays. */
export function claimWork() {
  const found = visitorWork();
  updateStudy((old) => ({
    ...old,
    ...mergeWork(savedParts(old), savedParts(found)),
    notes: [...old.notes, ...found.notes.filter(({ id }) => !old.notes.some((n) => n.id === id))],
  }));
  removeVisitorWork();
}
export function declineWork() {
  const id = currentOwner();
  if (id) window.localStorage.setItem(declined(id), visitorWork().changedAt ?? "undefined");
}

/** Deletes the work here and, for a logged-in student, in their account. */
export async function deleteEverywhere() {
  const id = active;
  if (id && status !== "off") {
    await running;
    const version = await call<number>("delete_progress");
    deleteStudy();
    writeMeta(id, { version, saved: currentWork().changedAt, sent: [] });
    return;
  }
  deleteStudy();
}
