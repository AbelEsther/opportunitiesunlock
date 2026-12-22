import { createFileRoute } from "@tanstack/react-router";

import { TextPage } from "@/components/site/TextPage";
import { site } from "@/lib/site";

const title = "Contact | Opportunities Unlock JAMB Mentorship";
const description = "How to report a mistake, raise a concern or ask us a question.";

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

const reasons = [
  {
    title: "A mistake in a question",
    text: "Tell us the subject and copy the question, so that we can find it.",
  },
  {
    title: "A problem with the site",
    text: "Tell us which page you were on, what happened, and the phone or computer you use.",
  },
  {
    title: "A concern about someone",
    text: "Tell us who is involved and what happened. We treat these messages first.",
  },
  {
    title: "Your personal information",
    text: "Ask for a copy of your information, or ask us to correct or delete it.",
  },
] as const;

function ContactPage() {
  return (
    <TextPage title="Contact">
      {site.contactEmail ? (
        <p>
          Email us at <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.
        </p>
      ) : (
        <p>
          We are setting up our contact address and will publish it here before student accounts
          open.
        </p>
      )}

      <h2>What to include</h2>
      <dl className="grid gap-5">
        {reasons.map((reason) => (
          <div key={reason.title}>
            <dt className="font-semibold">{reason.title}</dt>
            <dd className="text-muted-foreground">{reason.text}</dd>
          </div>
        ))}
      </dl>
      <p>Never send us a password, a JAMB PIN or bank details.</p>

      <h2>If someone is in danger</h2>
      <p>
        We are not an emergency service. In Nigeria, call <a href="tel:112">112</a>, and tell an
        adult you trust straight away.
      </p>
    </TextPage>
  );
}
