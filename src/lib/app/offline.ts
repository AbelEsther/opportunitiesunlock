import type { AnyRouter } from "@tanstack/react-router";

import { currentWeek } from "@/lib/study/plan";
import type { StudyState } from "@/lib/study/store";
import { findSubject, loadBank } from "@/lib/study/subjects";

/** Must match the name in public/sw.js. */
const CACHE = "opportunities-unlock-v1";
const DONE = "opportunities-unlock-offline";

type Saved = { date: string; subjects: string[]; build: string; week: number };

export const canWorkOffline = () => "caches" in window && "serviceWorker" in navigator;

/** The main script's address changes with every new version of the site. */
const build = () =>
  [...document.querySelectorAll<HTMLLinkElement | HTMLScriptElement>("link[href], script[src]")]
    .map((item) => ("href" in item ? item.href : item.src))
    .filter((address) => address.includes("/assets/"))
    .sort()[0] ?? "";

export function savedOffline(): Saved | null {
  try {
    return JSON.parse(window.localStorage.getItem(DONE) ?? "null") as Saved | null;
  } catch {
    return null;
  }
}

export function forgetOffline() {
  window.localStorage.removeItem(DONE);
}

const weekOf = (study: StudyState) => (study.plan ? currentWeek(study.plan, new Date()) : 0);

/** Saves the study pages and the student's own subjects, so both open without internet. */
export async function saveForOffline(router: AnyRouter, study: StudyState) {
  const subjects = study.setup?.subjects ?? [];
  const slugs = subjects.flatMap((name) => findSubject(name)?.slug ?? []);
  const week = weekOf(study);
  const weeks = study.plan
    ? [0, 1, 2, 3].map((n) => week + n).filter((n) => n <= (study.plan?.weeks ?? 0))
    : [];
  const pages = [
    "/practice",
    "/mock-exam",
    "/game-room",
    "/game-room/play",
    "/game-room/best",
    "/get-started",
    "/readiness-test",
    "/study-plan",
    "/my-progress",
    "/study-tutor",
    "/my-notes",
    "/install",
    "/key-dates",
    "/reading-text",
    "/practice/wounds-to-wings",
    "/exam-day",
    "/after-jamb",
    ...slugs.map((slug) => `/practice/${slug}`),
    ...weeks.map((n) => `/weekly-quiz/${n}`),
  ];
  await loadBank(subjects);
  await Promise.all(pages.map((to) => router.preloadRoute({ to })));

  const cache = await caches.open(CACHE);
  // Each page lists the scripts it needs, and preloading above has fetched the rest.
  const wanted = new Set(
    performance
      .getEntriesByType("resource")
      .map(({ name }) => name)
      .filter((name) => {
        const { origin, pathname } = new URL(name);
        return origin === location.origin && /^\/(assets|__l5e)\//.test(pathname);
      }),
  );
  for (const page of pages) {
    const response = await fetch(page);
    if (!response.ok) throw new Error(`Could not save ${page}`);
    const html = await response.clone().text();
    for (const [address] of html.matchAll(/\/(?:assets|__l5e)\/[\w./~-]+/g)) {
      wanted.add(new URL(address, location.origin).href);
    }
    await cache.put(page, response);
  }
  for (const address of wanted) {
    if (await cache.match(address)) continue;
    const response = await fetch(address);
    if (response.ok) await cache.put(address, response);
    // The site works without a picture, but not without one of its scripts.
    else if (/\.(js|css)$/.test(address)) throw new Error(`Could not save ${address}`);
  }
  const saved: Saved = { date: new Date().toISOString(), subjects, build: build(), week };
  window.localStorage.setItem(DONE, JSON.stringify(saved));
  return saved;
}

/** True when a student who saved the site for offline use has an old copy. */
export function offlineIsOld(study: StudyState) {
  const saved = savedOffline();
  if (!saved) return false;
  const subjects = study.setup?.subjects ?? [];
  return (
    saved.build !== build() ||
    saved.week !== weekOf(study) ||
    subjects.some((name) => !saved.subjects.includes(name))
  );
}
