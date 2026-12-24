import { createFileRoute } from "@tanstack/react-router";

import { Teaser } from "@/components/games/play/Teaser";
import { StudyPage } from "@/components/study/StudyPage";
import { site } from "@/lib/site";

const title = `Daily Brain Teaser | ${site.gamesLabel} | ${site.name}`;
const description = "One JAMB question for everyone, every day. Can you answer today’s?";

export const Route = createFileRoute("/game-room/teaser")({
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
  return (
    <StudyPage title="Daily Brain Teaser" intro="One question for everyone, every day.">
      <Teaser />
    </StudyPage>
  );
}
