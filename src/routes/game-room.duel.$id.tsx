import { createFileRoute } from "@tanstack/react-router";

import { DuelRoom } from "@/components/games/play/Duel";
import { NeedsLogin } from "@/components/games/NeedsLogin";
import { StudyPage } from "@/components/study/StudyPage";
import { site } from "@/lib/site";

const title = `JAMB Duel | ${site.gamesLabel} | ${site.name}`;
const description = "Two students, the same five JAMB questions. Who wins?";

export const Route = createFileRoute("/game-room/duel/$id")({
  head: () => ({
    meta: [
      { title },
      { name: "robots", content: "noindex" },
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
  const { id } = Route.useParams();
  return (
    <StudyPage title="JAMB Duel">
      <NeedsLogin>
        <DuelRoom key={id} id={id} />
      </NeedsLogin>
    </StudyPage>
  );
}
