import { createFileRoute } from "@tanstack/react-router";

import { GameRoom } from "@/components/games/GameRoom";
import { StudyPage } from "@/components/study/StudyPage";
import { useAccount } from "@/lib/account/use-account";
import { site } from "@/lib/site";
import { readCode, useRoom } from "@/lib/study/group-games";

const title = `Play with others | ${site.gamesLabel} | ${site.name}`;
const description = "Play a JAMB question game with other students.";

export const Route = createFileRoute("/game-room/with/$code")({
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
  const code = readCode(Route.useParams().code);
  const account = useAccount();
  // The same question as the room below asks, so it is asked only once.
  const room = useRoom(code, false, "email" in account ? account.email : "");
  return (
    <StudyPage title={room.data?.title ?? "Play with others"}>
      <GameRoom key={code} code={code} />
    </StudyPage>
  );
}
