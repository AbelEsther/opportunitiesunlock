import { createFileRoute } from "@tanstack/react-router";

import { NeedsLogin } from "@/components/games/NeedsLogin";
import { Quest } from "@/components/games/play/Quest";
import { StaffTeams } from "@/components/games/StaffTeams";
import { StudyPage } from "@/components/study/StudyPage";
import { useStaff } from "@/lib/account/staff";
import { site } from "@/lib/site";

const title = `Team Quest | ${site.gamesLabel} | ${site.name}`;
const description = "Up to five students, one shared goal every week.";

export const Route = createFileRoute("/game-room/team")({
  validateSearch: (search: Record<string, unknown>): { code?: string } =>
    typeof search["code"] === "string" || typeof search["code"] === "number"
      ? { code: String(search["code"]).slice(0, 12) }
      : {},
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
  const { code } = Route.useSearch();
  const staff = useStaff();
  return (
    <StudyPage title="Team Quest">
      <NeedsLogin>{staff ? <StaffTeams /> : <Quest code={code ?? ""} />}</NeedsLogin>
    </StudyPage>
  );
}
