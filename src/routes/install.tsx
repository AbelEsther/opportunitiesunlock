import { createFileRoute, useRouter } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { Check, Download, Wifi } from "lucide-react";
import { useEffect, useState } from "react";

import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { canWorkOffline, savedOffline, saveForOffline } from "@/lib/app/offline";
import { useInstall, useOnline } from "@/lib/app/use-app";
import { site } from "@/lib/site";
import { useStudy, type StudyState } from "@/lib/study/store";

const title = "Install the app | Opportunities Unlock JAMB Mentorship";
const description =
  "Put Opportunities Unlock on your phone or computer, and study without internet.";

export const Route = createFileRoute("/install")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: InstallPage,
});

const guides = [
  {
    device: "Android phone or tablet",
    steps: [
      "Open this page in Chrome.",
      "Tap the three dots at the top right.",
      "Tap “Add to Home screen” or “Install app”.",
      "Tap “Install”.",
    ],
  },
  {
    device: "iPhone or iPad",
    steps: [
      "Open this page in Safari.",
      "Tap the Share button, the square with an arrow pointing up.",
      "Scroll down and tap “Add to Home Screen”.",
      "Tap “Add”.",
    ],
  },
  {
    device: "Computer",
    steps: [
      "Open this page in Chrome or Edge.",
      "Click the install icon at the right end of the address bar.",
      "Click “Install”.",
      "On a Mac with Safari, click File, then “Add to Dock”.",
    ],
  },
] as const;

const offline = [
  "Practice and the readiness test",
  "Your study plan and timetable",
  "Weekly quizzes",
  "My Notes",
] as const;
const online = [
  `The ${site.tutorLabel}`,
  "Adding files and photos",
  "Logging in and creating an account",
  "Messages with a mentor, when they open",
] as const;

function InstallPage() {
  const install = useInstall();
  const study = useStudy();
  return (
    <StudyPage
      title={site.installLabel}
      intro="Open the site from your home screen like any other app. It is free, takes a few seconds and needs no app store."
    >
      <div className="grid gap-14">
        <section>
          {install ? (
            <button
              type="button"
              className={buttonClass("cta", "mb-10 min-h-14 px-7 text-lg")}
              onClick={() => void install()}
            >
              <Download className="size-5" aria-hidden="true" />
              {site.installLabel}
            </button>
          ) : null}
          <div className="grid gap-10 md:grid-cols-3">
            {guides.map(({ device, steps }) => (
              <div key={device}>
                <h2 className="text-xl font-bold">{device}</h2>
                <ol className="mt-3 grid list-decimal gap-2 pl-5 marker:font-bold">
                  {steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl bg-tint px-6 py-8 sm:px-8">
          <h2 className="text-2xl font-bold md:text-3xl">Study without internet</h2>
          <p className="mt-2 max-w-2xl text-lg">
            Save your pages and practice questions on this device while you are connected. Do this
            once in your browser and, on an iPhone, once more in the installed app.
          </p>
          {study ? <OfflineButton study={study} /> : <Loading />}
        </section>

        <section className="grid gap-10 sm:grid-cols-2">
          <List title="Works without internet" items={offline} icon="check" />
          <List title="Needs internet" items={online} icon="wifi" />
        </section>
      </div>
    </StudyPage>
  );
}

function List({
  title,
  items,
  icon,
}: {
  title: string;
  items: readonly string[];
  icon: "check" | "wifi";
}) {
  const Icon = icon === "check" ? Check : Wifi;
  return (
    <div>
      <h2 className="text-xl font-bold">{title}</h2>
      <ul className="mt-3 grid gap-2">
        {items.map((item) => (
          <li key={item} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
            <Icon className="mt-0.5 size-5 text-primary" aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function OfflineButton({ study }: { study: StudyState }) {
  const router = useRouter();
  const isOnline = useOnline();
  const [saved, setSaved] = useState<ReturnType<typeof savedOffline>>(null);
  const [status, setStatus] = useState<"idle" | "busy" | "failed">("idle");
  useEffect(() => setSaved(savedOffline()), []);

  if (!canWorkOffline()) {
    return <p className="mt-4 font-semibold">This browser cannot save the site. Try Chrome.</p>;
  }
  const save = async () => {
    setStatus("busy");
    try {
      setSaved(await saveForOffline(router, study));
      setStatus("idle");
    } catch {
      setStatus("failed");
    }
  };
  return (
    <div className="mt-5">
      <button
        type="button"
        disabled={status === "busy" || !isOnline}
        className={buttonClass(saved ? "outline" : "cta", "disabled:opacity-60")}
        onClick={() => void save()}
      >
        {status === "busy" ? "Saving…" : saved ? "Save again" : "Save for offline use"}
      </button>
      <p role="status" className="mt-3 font-medium">
        {status === "failed"
          ? "It did not finish. Check your connection, then try again."
          : saved
            ? `Saved on ${format(parseISO(saved.date), "d MMMM")}${
                saved.subjects.length
                  ? `, with questions for ${saved.subjects.join(", ")}`
                  : ". Choose your subjects first to save questions too"
              }.`
            : ""}
      </p>
    </div>
  );
}
