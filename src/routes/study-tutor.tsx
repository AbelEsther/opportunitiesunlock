import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";

import { StudyPage } from "@/components/study/StudyPage";
import { TutorRoom } from "@/components/tutor/TutorRoom";
import { site } from "@/lib/site";

const title = `AI study tutor | ${site.name}`;
const description =
  "Choose a JAMB topic or add your own notes, and have it explained in a way that suits you.";

export const Route = createFileRoute("/study-tutor")({
  validateSearch: z.object({
    subject: z.string().max(60).optional().catch(undefined),
    topic: z.string().max(200).optional().catch(undefined),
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
  component: StudyTutor,
});

function StudyTutor() {
  const { subject, topic } = Route.useSearch();
  const navigate = useNavigate();
  return (
    <StudyPage
      title={site.tutorLabel}
      intro="Choose a topic, or add your own notes, and have it explained in a way that suits you."
    >
      <TutorRoom
        subject={subject}
        topic={topic}
        onStarted={() => void navigate({ to: "/study-tutor", search: {}, replace: true })}
      />
    </StudyPage>
  );
}
