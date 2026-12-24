import { createFileRoute } from "@tanstack/react-router";

import { Best } from "@/components/games/play/Best";
import { NeedsLogin } from "@/components/games/NeedsLogin";
import { StudyPage } from "@/components/study/StudyPage";
import { site } from "@/lib/site";
import { findBySlug } from "@/lib/study/subjects";

const title = `Beat Your Best | ${site.gamesLabel} | ${site.name}`;
const description = "A 60-second challenge against your own best score.";

export const Route = createFileRoute("/game-room/best")({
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
    <StudyPage title="Beat Your Best">
      <NeedsLogin>
        <Best first={findBySlug(subject ?? "")?.name ?? ""} />
      </NeedsLogin>
    </StudyPage>
  );
}
