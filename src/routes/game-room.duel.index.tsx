import { createFileRoute } from "@tanstack/react-router";

import { DuelLobby } from "@/components/games/play/Duel";
import { NeedsLogin } from "@/components/games/NeedsLogin";
import { StudyPage } from "@/components/study/StudyPage";
import { site } from "@/lib/site";
import { findBySlug } from "@/lib/study/subjects";

const title = `JAMB Duel | ${site.gamesLabel} | ${site.name}`;
const description = "Two students, the same five JAMB questions. Who wins?";

export const Route = createFileRoute("/game-room/duel/")({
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
    <StudyPage title="JAMB Duel">
      <NeedsLogin>
        <DuelLobby first={findBySlug(subject ?? "")?.name ?? ""} />
      </NeedsLogin>
    </StudyPage>
  );
}
