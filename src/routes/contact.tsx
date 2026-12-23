import { createFileRoute } from "@tanstack/react-router";

import { JoinBanner } from "@/components/site/JoinBanner";
import { TextPage } from "@/components/site/TextPage";
import { site } from "@/lib/site";

const title = `Contact | ${site.name}`;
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
    title: "Concern about a person",
    subject: "URGENT: concern about a person",
    text: "Tell us who is involved and what happened. We read these messages first.",
  },
  {
    title: "Wrong question",
    subject: "Wrong question",
    text: "Tell us the subject and copy the question, so that we can find it.",
  },
  {
    title: "Technical problem",
    subject: "Technical problem",
    text: "Tell us which page you were on, what happened, and the phone or computer you use.",
  },
  {
    title: "Something else",
    subject: `Question about ${site.name}`,
    text: "This includes asking for a copy of your information, or asking us to correct or delete it.",
  },
] as const;

function ContactPage() {
  return (
    <TextPage title="Contact" foot={<JoinBanner />}>
      <p>
        Email us at <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.
      </p>

      <h2>Report a problem</h2>
      <p>Choose one to start an email to us.</p>
      <dl className="grid gap-5">
        {reasons.map((reason) => (
          <div key={reason.title}>
            <dt className="font-semibold">
              <a
                href={`mailto:${site.contactEmail}?subject=${encodeURIComponent(reason.subject)}`}
                className="inline-flex min-h-11 items-center"
              >
                {reason.title}
              </a>
            </dt>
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
