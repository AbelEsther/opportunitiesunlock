import { createFileRoute } from "@tanstack/react-router";

import { Campus } from "@/components/games/play/Campus";
import { NeedsLogin } from "@/components/games/NeedsLogin";
import { StudyPage } from "@/components/study/StudyPage";
import { site } from "@/lib/site";
import { findBySlug } from "@/lib/study/subjects";

const title = `Unlock the Campus | ${site.gamesLabel} | ${site.name}`;
const description = "Unlock a campus, one topic challenge at a time.";

export const Route = createFileRoute("/game-room/campus")({
  validateSearch: (search: Record<string, unknown>): { subject?: string } =>
    typeof search["subject"] === "string" ? { subject: search["subject"] } : {},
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
  component: Page,
});

function Page() {
  const { subject } = Route.useSearch();
  return (
    <StudyPage title="Unlock the Campus">
      <NeedsLogin>
        <Campus first={findBySlug(subject ?? "")?.name ?? ""} />
      </NeedsLogin>
    </StudyPage>
  );
}
