import { createFileRoute, Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useState } from "react";

import { ClassList } from "@/components/live/ClassList";
import { ListState, LiveNotices, ReportConcern, RoleNote, Section } from "@/components/live/parts";
import { Requests } from "@/components/live/Requests";
import { SampleLesson } from "@/components/live/SampleLesson";
import { buttonClass } from "@/components/site/buttons";
import { StudyPage } from "@/components/study/StudyPage";
import { isHost, useLiveLists } from "@/lib/live/api";
import { classPhase, useNow } from "@/lib/live/time";
import { site } from "@/lib/site";
import { subjects } from "@/lib/study/subjects";

const title = `Live classes | ${site.name}`;
const description = "Join small online JAMB classes with mentors, or ask for the topic you need.";

export const Route = createFileRoute("/live-classes/")({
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
  component: LiveClasses,
});

function LiveClasses() {
  const lists = useLiveLists();
  const { role } = lists;
  const now = useNow();
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("");
  const words = search.trim().toLowerCase();
  const takesPart = role === "student" || isHost(role);
  const ready = lists.status === "ready" && takesPart;
  const shown = lists.classes.filter(
    (item) =>
      (!subject || item.subject === subject) &&
      [item.title, item.topic, item.teacher_name].some((text) =>
        text.toLowerCase().includes(words),
      ),
  );
  const at = (item: (typeof shown)[number]) => classPhase(item, now);
  const live = shown.filter((item) => at(item) === "live" && !item.cancelled);
  const upcoming = shown.filter((item) => at(item) === "later" || at(item) === "open");
  const past = shown.filter((item) => at(item) === "over" && !item.cancelled).reverse();
  const replays = past.filter((item) => item.replay_url);
  const others = past.filter((item) => !item.replay_url);

  return (
    <StudyPage
      title={site.classesLabel}
      intro="Join a teacher online with Google Meet or Zoom. All times are Nigerian time (WAT)."
    >
      <LiveNotices />
      <div className="grid gap-16">
        {isHost(role) && lists.status === "ready" ? (
          <Link to="/live-classes/host" className={buttonClass("cta", "justify-self-start")}>
            Schedule a class
          </Link>
        ) : null}
        {lists.status !== "ready" ? (
          <ListState lists={lists} what="Live classes" />
        ) : !takesPart ? (
          <RoleNote role={role} what="live classes" />
        ) : lists.classes.length === 0 ? (
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold">There are no classes yet</h2>
            <p className="mt-2 text-lg">
              {isHost(role)
                ? "Schedule the first one, or look at the topics students have asked for."
                : "Tell us which topic you need. When a class is scheduled for you, it will appear here and in your study plan."}
            </p>
            {role === "student" ? (
              <a href="#requests" className={buttonClass("cta", "mt-5")}>
                Request a class
              </a>
            ) : null}
          </div>
        ) : (
          <>
            <form
              role="search"
              className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_16rem]"
              onSubmit={(event) => event.preventDefault()}
            >
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Search by topic or teacher"
                  placeholder="Search by topic or teacher"
                  className="min-h-12 w-full rounded-full border-2 border-input bg-background pl-12 pr-4"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
              <select
                aria-label="Subject"
                className="min-h-12 w-full rounded-full border-2 border-input bg-background px-4"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
              >
                <option value="">All subjects</option>
                {subjects.map(({ name }) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </form>
            <Section id="live" title="Live now">
              {live.length ? (
                <ClassList items={live} now={now} />
              ) : (
                <p className="text-lg">No class is on right now.</p>
              )}
            </Section>
            <Section id="upcoming" title="Upcoming">
              {upcoming.length ? (
                <ClassList items={upcoming} now={now} />
              ) : (
                <p className="text-lg">
                  {words || subject ? "No upcoming class matches." : "No class is scheduled yet."}
                </p>
              )}
            </Section>
            <Section id="replays" title="Replays">
              {replays.length ? (
                <ClassList items={replays} now={now} />
              ) : (
                <p className="text-lg">
                  Replays appear here when a teacher adds one after a class.
                </p>
              )}
            </Section>
            {others.length ? (
              <details>
                <summary className="min-h-11 cursor-pointer text-lg font-semibold text-primary">
                  Past classes without a replay ({others.length})
                </summary>
                <div className="mt-3">
                  <ClassList items={others.slice(0, 30)} now={now} />
                </div>
              </details>
            ) : null}
          </>
        )}
        {ready ? (
          <Section
            id="requests"
            title={
              role === "student"
                ? "Request a class"
                : role === "mentor"
                  ? "Request a class, or teach one"
                  : "Requested classes"
            }
          >
            <Requests lists={lists} />
          </Section>
        ) : null}
        <Section id="sample" title="See how a class works">
          <SampleLesson />
        </Section>
        <Section id="safety" title="Data and safety">
          <ul className="grid max-w-3xl list-disc gap-2 pl-6 text-lg">
            <li>To save data, keep your camera off. If your connection is weak, use sound only.</li>
            <li>Your camera is always your choice. No teacher may ask you to turn it on.</li>
            <li>If a class will be recorded, we tell you before you join.</li>
            <li>Do not share your phone number, address, JAMB password or PIN in a class.</li>
            <li>Only approved mentors and administrators can host.</li>
          </ul>
          {ready ? (
            <div className="mt-6">
              <ReportConcern />
            </div>
          ) : null}
        </Section>
      </div>
    </StudyPage>
  );
}
