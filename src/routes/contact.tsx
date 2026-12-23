import { createFileRoute } from "@tanstack/react-router";

import { ContactForm } from "@/components/site/ContactForm";
import { JoinBanner } from "@/components/site/JoinBanner";
import { TextPage } from "@/components/site/TextPage";
import { site } from "@/lib/site";

const title = `Contact | ${site.name}`;
const description = "Send us a message to report a mistake, raise a concern or ask a question.";

export const Route = createFileRoute("/contact")({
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
  component: ContactPage,
});

function ContactPage() {
  return (
    <TextPage title="Contact" foot={<JoinBanner />}>
      <ContactForm />
      <p>
        You can also email us at <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.
      </p>
    </TextPage>
  );
}
