import { createFileRoute } from "@tanstack/react-router";

import { CompetitionRoom } from "@/components/games/play/Competition";
import { NeedsLogin } from "@/components/games/NeedsLogin";
import { StudyPage } from "@/components/study/StudyPage";
import { site } from "@/lib/site";

const title = `Competition | ${site.gamesLabel} | ${site.name}`;
const description = "A JAMB game competition set up by a mentor.";

export const Route = createFileRoute("/game-room/competition/$id")({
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
    <StudyPage title="Competition">
      <NeedsLogin>
        <CompetitionRoom key={id} id={id} />
      </NeedsLogin>
    </StudyPage>
  );
}
