import { useEffect, useSyncExternalStore } from "react";

import { supabase } from "@/integrations/supabase/client";

/** How a student likes the site to look, kept on the device and on their account. */
export type Display = {
  size: "standard" | "large" | "extra-large";
  background: "white" | "cream" | "blue" | "dark";
  easy: boolean;
  lowData: boolean;
  /** Extra time in practice and tests, as a percentage. */
  extraTime: 0 | 25 | 50 | 100;
};

const KEY = "opportunities-unlock-display";
const standard: Display = {
  size: "standard",
  background: "white",
  easy: false,
  lowData: false,
  extraTime: 0,
};

const pick = <T>(value: unknown, allowed: readonly T[], otherwise: T) =>
  allowed.includes(value as T) ? (value as T) : otherwise;

function clean(value: unknown): Display {
  const from = (value ?? {}) as Partial<Record<keyof Display, unknown>>;
  return {
    size: pick(from.size, ["standard", "large", "extra-large"], "standard"),
    background: pick(from.background, ["white", "cream", "blue", "dark"], "white"),
    easy: from.easy === true,
    lowData: from.lowData === true,
    extraTime: pick(from.extraTime, [0, 25, 50, 100], 0),
  };
}

let display: Display | null = null;
const listeners = new Set<() => void>();

function read() {
  if (display) return display;
  try {
    display = clean(JSON.parse(window.localStorage.getItem(KEY) ?? "null"));
  } catch {
    display = standard;
  }
  return display;
}

function show(next: Display) {
  display = next;
  const { dataset } = document.documentElement;
  dataset["size"] = next.size;
  dataset["background"] = next.background;
  dataset["easy"] = String(next.easy);
  dataset["lowData"] = String(next.lowData);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // The choice still applies until the page is closed.
  }
  listeners.forEach((listener) => listener());
}

/** Runs in the page's head, so the choices apply before anything is drawn. */
export const displayScript = `try{var d=JSON.parse(localStorage.getItem("${KEY}")||"null");if(d){var s=document.documentElement.dataset;s.size=d.size;s.background=d.background;s.easy=d.easy;s.lowData=d.lowData}}catch(e){}`;

let timer = 0;

export function changeDisplay(change: Partial<Display>) {
  const next = { ...read(), ...change };
  show(next);
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) return supabase.auth.updateUser({ data: { display: next } });
      return undefined;
    });
  }, 1500);
}

export const useDisplay = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read,
    () => standard,
  );

/** Brings a student's choices to a new device when they log in. */
export function useDisplayFromAccount() {
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      const saved: unknown = session?.user.user_metadata["display"];
      if (event === "SIGNED_IN" && saved && !window.localStorage.getItem(KEY)) show(clean(saved));
    });
    return () => data.subscription.unsubscribe();
  }, []);
}

export const withExtraTime = (minutes: number, { extraTime }: Display) =>
  Math.ceil(minutes * (1 + extraTime / 100));

const OPEN = "open-display-panel";
/** Opens the display panel from somewhere else on the page, such as Settings. */
export const openDisplayPanel = () => window.dispatchEvent(new Event(OPEN));
export const onOpenDisplayPanel = (open: () => void) => {
  window.addEventListener(OPEN, open);
  return () => window.removeEventListener(OPEN, open);
};
