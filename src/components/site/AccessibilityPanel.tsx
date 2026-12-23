import { Accessibility, Pause, Play, Square } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Choice } from "@/components/study/Choice";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  changeDisplay,
  onOpenDisplayPanel,
  useDisplay,
  useDisplayFromAccount,
} from "@/lib/app/display";

import { buttonClass } from "./buttons";

const SPEEDS = [
  ["Slow", 0.75],
  ["Normal", 1],
  ["Fast", 1.25],
] as const;

const READABLE = "h1,h2,h3,p,li,legend,label,dt,dd,summary,figcaption";

/** The words on the page in order, or only the question while a student is taking a test. */
function pageText() {
  const area = document.querySelector("[data-read-aloud]") ?? document.querySelector("main");
  if (!area) return [];
  return [...area.querySelectorAll<HTMLElement>(READABLE)]
    .filter((item) => !item.querySelector(READABLE) && item.getClientRects().length > 0)
    .filter((item) => !item.closest(".sr-only, [aria-hidden='true']"))
    .map((item) => item.innerText.replace(/_{2,}/g, " blank ").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/**
 * Reads one piece at a time and remembers its place. Pausing stops the voice and starts again
 * from that piece, because the browser's own pause does not work on many phones.
 */
function useReader() {
  const [state, setState] = useState<"off" | "reading" | "paused">("off");
  const [speed, setSpeed] = useState(1);
  const place = useRef({ text: [] as string[], at: 0, run: 0 });

  const speakFrom = (at: number, rate: number) => {
    const { speechSynthesis } = window;
    speechSynthesis.cancel();
    const run = (place.current.run += 1);
    place.current.at = at;
    const next = place.current.text[at];
    if (next === undefined) return setState("off");
    const words = new SpeechSynthesisUtterance(next);
    const voices = speechSynthesis.getVoices();
    const voice =
      voices.find(({ lang }) => /^en[-_]NG/i.test(lang)) ??
      voices.find(({ lang }) => /^en[-_]GB/i.test(lang));
    if (voice) words.voice = voice;
    words.lang = voice?.lang ?? "en-GB";
    words.rate = rate;
    words.onend = () => {
      if (place.current.run === run) speakFrom(at + 1, rate);
    };
    words.onerror = () => {
      if (place.current.run === run) setState("off");
    };
    speechSynthesis.speak(words);
    return setState("reading");
  };
  const halt = (to: "off" | "paused") => {
    place.current.run += 1;
    window.speechSynthesis.cancel();
    setState(to);
  };
  useEffect(
    () => () => {
      place.current.run += 1;
      window.speechSynthesis?.cancel();
    },
    [],
  );
  return {
    state,
    speed,
    start: () => {
      place.current.text = pageText();
      speakFrom(0, speed);
    },
    resume: () => speakFrom(place.current.at, speed),
    pause: () => halt("paused"),
    stop: () => halt("off"),
    changeSpeed: (rate: number) => {
      setSpeed(rate);
      if (state === "reading") speakFrom(place.current.at, rate);
    },
  };
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="font-display text-lg font-bold">{title}</legend>
      <div className="mt-2 flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

export function AccessibilityPanel() {
  const display = useDisplay();
  const reader = useReader();
  const [open, setOpen] = useState(false);
  useEffect(() => onOpenDisplayPanel(() => setOpen(true)), []);
  const [canRead, setCanRead] = useState(false);
  useDisplayFromAccount();
  useEffect(() => setCanRead("speechSynthesis" in window), []);

  const round = "inline-flex size-12 items-center justify-center rounded-full";
  return (
    <div className="fixed bottom-4 left-4 z-40 flex items-center gap-1 rounded-full bg-deep p-1 text-deep-foreground shadow-lift print:hidden">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger
          className={`${round} on-colour hover:bg-primary hover:text-primary-foreground`}
        >
          <Accessibility className="size-6" aria-hidden="true" />
          <span className="sr-only">Accessibility</span>
        </DialogTrigger>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <div>
            <DialogTitle className="text-2xl font-bold">Accessibility</DialogTitle>
            <DialogDescription className="mt-2 text-base">
              Your choices are kept on this device, and on your account if you are logged in.
            </DialogDescription>
          </div>
          <div className="grid gap-6">
            <Group title="Text size">
              {(
                [
                  ["standard", "Standard"],
                  ["large", "Large"],
                  ["extra-large", "Extra large"],
                ] as const
              ).map(([size, label]) => (
                <Choice
                  key={size}
                  type="radio"
                  name="text-size"
                  checked={display.size === size}
                  onChange={() => changeDisplay({ size })}
                >
                  {label}
                </Choice>
              ))}
            </Group>
            <Group title="Background">
              {(
                [
                  ["white", "White"],
                  ["cream", "Cream"],
                  ["blue", "Pale blue"],
                  ["dark", "Dark"],
                ] as const
              ).map(([background, label]) => (
                <Choice
                  key={background}
                  type="radio"
                  name="background"
                  checked={display.background === background}
                  onChange={() => changeDisplay({ background })}
                >
                  {label}
                </Choice>
              ))}
            </Group>
            <Group title="Reading and data">
              <Choice
                type="checkbox"
                name="easy"
                checked={display.easy}
                onChange={() => changeDisplay({ easy: !display.easy })}
              >
                Easier to read
              </Choice>
              <Choice
                type="checkbox"
                name="low-data"
                checked={display.lowData}
                onChange={() => changeDisplay({ lowData: !display.lowData })}
              >
                Use less data
              </Choice>
              <p className="w-full text-muted-foreground">
                “Easier to read” uses a clear font, wider spacing and shorter lines. “Use less data”
                leaves out decorative pictures and movement.
              </p>
            </Group>
            <Group title="Read aloud">
              {canRead ? (
                <>
                  <button
                    type="button"
                    className={buttonClass("cta")}
                    onClick={() => {
                      // The panel covers the page, so close it before finding what to read.
                      setOpen(false);
                      window.setTimeout(reader.start, 300);
                    }}
                  >
                    <Play className="size-5" aria-hidden="true" />
                    Read this page
                  </button>
                  {SPEEDS.map(([label, rate]) => (
                    <Choice
                      key={label}
                      type="radio"
                      name="speed"
                      checked={reader.speed === rate}
                      onChange={() => reader.changeSpeed(rate)}
                    >
                      {label}
                    </Choice>
                  ))}
                </>
              ) : (
                <p>This browser cannot read pages aloud. Try Chrome or Safari.</p>
              )}
            </Group>
            <Group title="Extra time in practice and tests">
              {([0, 25, 50, 100] as const).map((extraTime) => (
                <Choice
                  key={extraTime}
                  type="radio"
                  name="extra-time"
                  checked={display.extraTime === extraTime}
                  onChange={() => changeDisplay({ extraTime })}
                >
                  {extraTime === 0 ? "None" : `${extraTime}% more`}
                </Choice>
              ))}
              <p className="w-full text-muted-foreground">
                This applies to the next test you start on this website only. If you need extra time
                or other support in the real exam, ask JAMB when you register.
              </p>
            </Group>
          </div>
        </DialogContent>
      </Dialog>
      {reader.state === "off" ? null : (
        <>
          <button
            type="button"
            className={`${round} on-colour`}
            aria-label={reader.state === "reading" ? "Pause reading" : "Carry on reading"}
            onClick={reader.state === "reading" ? reader.pause : reader.resume}
          >
            {reader.state === "reading" ? (
              <Pause className="size-6" aria-hidden="true" />
            ) : (
              <Play className="size-6" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            className={`${round} on-colour`}
            aria-label="Stop reading"
            onClick={reader.stop}
          >
            <Square className="size-5" aria-hidden="true" />
          </button>
        </>
      )}
    </div>
  );
}
