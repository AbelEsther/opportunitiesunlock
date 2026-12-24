import { createFileRoute } from "@tanstack/react-router";

import { CreateQuiz, type QuizSearch } from "@/components/live/CreateQuiz";
import { StudyPage } from "@/components/study/StudyPage";
import { site } from "@/lib/site";

const text = (value: unknown) => (typeof value === "string" && value ? value : undefined);

const title = `Create a live quiz | ${site.name}`;
const description = "For mentors and administrators: create a live quiz.";

export const Route = createFileRoute("/live-quizzes/host")({
  validateSearch: (search: Record<string, unknown>): QuizSearch => ({
    id: text(search["id"]),
    copy: text(search["copy"]),
    week: text(search["week"]),
    for: text(search["for"]),
  }),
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
  component: HostPage,
});

function HostPage() {
  const search = Route.useSearch();
  return (
    <StudyPage title={search.id ? "Change this quiz" : "Create a live quiz"}>
      <CreateQuiz search={search} />
    </StudyPage>
  );
}
