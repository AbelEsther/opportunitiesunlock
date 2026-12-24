import { createFileRoute } from "@tanstack/react-router";

import { ContactForm } from "@/components/site/ContactForm";
import { JoinBanner } from "@/components/site/JoinBanner";
import { TextPage } from "@/components/site/TextPage";
import { site } from "@/lib/site";

const title = `Contact | ${site.name}`;
const description = "Send us a message to ask a question or report a mistake.";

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
    <TextPage title="Contact" wide>
      <div className="grid items-start gap-12 lg:grid-cols-[3fr_2fr] lg:gap-14">
        <div className="min-w-0 text-lg [&_a]:font-semibold [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4">
          <ContactForm />
        </div>
        <JoinBanner />
      </div>
    </TextPage>
  );
}
