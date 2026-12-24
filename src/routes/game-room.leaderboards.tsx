import { createFileRoute } from "@tanstack/react-router";

import { Boards } from "@/components/games/play/Boards";
import { NeedsLogin } from "@/components/games/NeedsLogin";
import { StudyPage } from "@/components/study/StudyPage";
import { site } from "@/lib/site";

const title = `Leaderboards | ${site.gamesLabel} | ${site.name}`;
const description = "The top players in the Game room, this week and of all time.";

export const Route = createFileRoute("/game-room/leaderboards")({
  validateSearch: (search: Record<string, unknown>): { board?: "team" } =>
    search["board"] === "team" ? { board: "team" } : {},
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
  const { board } = Route.useSearch();
  return (
    <StudyPage title="Leaderboards">
      <NeedsLogin>
        <Boards key={board ?? ""} team={board === "team"} />
      </NeedsLogin>
    </StudyPage>
  );
}
