import { createFileRoute, Link } from "@tanstack/react-router";

import { TextPage } from "@/components/site/TextPage";
import { site } from "@/lib/site";

const title = "Privacy | Opportunities Unlock JAMB Mentorship";
const description =
  "What we save when you use the site, where it is kept, and the choices you have.";

export const Route = createFileRoute("/privacy")({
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
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <TextPage title="Privacy" note="Draft, last updated 22 December 2026.">
      <p>
        This page explains what {site.shortName} saves about you, why, and what you can do about it.
      </p>

      <h2>What we save today</h2>
      <p>
        You can use the readiness test, practice and study plan without an account. Your subjects,
        study times, answers, scores and plan are saved in your own browser, on your own device. We
        do not receive them, and neither does a mentor.
      </p>
      <p>
        You can delete this at any time with the “Delete my saved work” button on the{" "}
        <Link to="/practice">Practice page</Link>. Anyone who uses the same browser can see your
        work, so delete it when you finish on a shared device.
      </p>

      <h2>What other companies receive</h2>
      <p>
        Lovable hosts this website, and our lettering comes from Google Fonts. Like most websites,
        opening a page sends them technical details such as your internet address and browser type.
      </p>

      <h2>What we will save when accounts open</h2>
      <ul>
        <li>
          <strong>Students:</strong> name, email address, state, JAMB subjects, exam year and
          whether you are 18 or over. We will also save study plans and scores.
        </li>
        <li>
          <strong>Students under 18:</strong> a parent or guardian’s name and email address, so that
          we can ask for their consent.
        </li>
        <li>
          <strong>Mentors:</strong> name, email address, subjects, a short bio, experience and
          reasons for applying.
        </li>
      </ul>
      <p>
        We will use this to run your account, match students with mentors and keep students safe. We
        will not sell it or use it for advertising.
      </p>

      <h2>Who will be able to see it</h2>
      <ul>
        <li>You will see your own information.</li>
        <li>
          A mentor will see only the students linked to them, and never a parent or guardian’s
          contact details.
        </li>
        <li>Our administrators will see what they need to run the programme and keep it safe.</li>
      </ul>

      <h2>If you are under 18</h2>
      <p>
        You will need consent from a parent or guardian before you can be linked with a mentor. They
        can withdraw it at any time.
      </p>

      <h2>Your choices</h2>
      <p>
        You can ask for a copy of your information, ask us to correct it, or ask us to delete it. We
        will keep account information only while your account is open and for as long as the law
        requires. To ask, use our <Link to="/contact">Contact page</Link>.
      </p>

      <h2>Changes to this page</h2>
      <p>
        We will update this page before student accounts open and whenever we change what we save.
      </p>
    </TextPage>
  );
}
