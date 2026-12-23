import { createFileRoute } from "@tanstack/react-router";

import { ScheduleClass, type ClassSearch } from "@/components/live/ScheduleClass";
import { StudyPage } from "@/components/study/StudyPage";
import { site } from "@/lib/site";

const text = (value: unknown) => (typeof value === "string" && value ? value : undefined);

const title = `Schedule a class | ${site.name}`;
const description = "For mentors and administrators: schedule a live class.";

export const Route = createFileRoute("/live-classes/host")({
  validateSearch: (search: Record<string, unknown>): ClassSearch => ({
    id: text(search["id"]),
    request: text(search["request"]),
    subject: text(search["subject"]),
    topic: text(search["topic"]),
  }),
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
  component: HostPage,
});

function HostPage() {
  const search = Route.useSearch();
  return (
    <StudyPage title={search.id ? "Change this class" : "Schedule a class"}>
      <ScheduleClass search={search} />
    </StudyPage>
  );
}
