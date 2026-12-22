import { useSyncExternalStore } from "react";

/** The browser's own install prompt, which Chrome and Edge offer once and only early on. */
type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let prompt: InstallEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());

type EarlyWindow = Window & { installEvent?: InstallEvent };

/** Runs in the page's head, because the offer can come before the rest of the page is ready. */
export const installScript = `;addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.installEvent=e});`;

export function startApp() {
  prompt = (window as EarlyWindow).installEvent ?? null;
  if (prompt) tell();
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    prompt = event as InstallEvent;
    tell();
  });
  window.addEventListener("appinstalled", () => {
    prompt = null;
    installed = true;
    tell();
  });
  // Not inside the Lovable editor's preview, where saved pages would hide the latest changes.
  const framed = window.self !== window.top;
  if (import.meta.env.PROD && !framed && "serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch((error) => console.error(error));
  }
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** A function that shows the browser's install box, or null if this browser has none ready. */
export function useInstall() {
  const event = useSyncExternalStore(
    subscribe,
    () => prompt,
    () => null,
  );
  if (!event) return null;
  return async () => {
    await event.prompt();
    await event.userChoice;
    prompt = null;
    tell();
  };
}

/** True inside the installed app, and straight after installing it. */
export const useIsInstalled = () =>
  useSyncExternalStore(
    subscribe,
    () =>
      installed ||
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    () => false,
  );

const subscribeOnline = (listener: () => void) => {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
};

export const useOnline = () =>
  useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
