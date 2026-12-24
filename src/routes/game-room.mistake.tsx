import { createFileRoute } from "@tanstack/react-router";

import { Mistake } from "@/components/games/play/Mistake";
import { NeedsLogin } from "@/components/games/NeedsLogin";
import { StudyPage } from "@/components/study/StudyPage";
import { site } from "@/lib/site";
import { findBySlug } from "@/lib/study/subjects";

const title = `Spot the Mistake | ${site.gamesLabel} | ${site.name}`;
const description = "Four lines, and one is wrong. Can you find the mistake?";

export const Route = createFileRoute("/game-room/mistake")({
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
    <StudyPage title="Spot the Mistake">
      <NeedsLogin>
        <Mistake first={findBySlug(subject ?? "")?.name ?? ""} />
      </NeedsLogin>
    </StudyPage>
  );
}
