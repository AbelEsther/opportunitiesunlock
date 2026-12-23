import { createFileRoute, Link } from "@tanstack/react-router";

import { TextPage } from "@/components/site/TextPage";
import { CODE_VERSION } from "@/lib/account/mentor-application";
import { site } from "@/lib/site";

const title = `Mentor code of conduct and safeguarding | ${site.name}`;
const description = "The rules every mentor follows to keep students safe and respected.";

export const Route = createFileRoute("/mentor-code")({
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
  component: MentorCodePage,
});

function MentorCodePage() {
  return (
    <TextPage
      title="Mentor code of conduct and safeguarding"
      note={`Last updated ${CODE_VERSION}.`}
    >
      <p>
        Many of our students are under 18. Every mentor agrees to these rules before {site.owner}{" "}
        reviews their application.
      </p>

      <h2>How to treat students</h2>
      <ul>
        <li>Be patient, kind and respectful, whatever a student’s scores are.</li>
        <li>
          Treat every student fairly, whatever their sex, religion, ethnic group, disability, school
          or background.
        </li>
        <li>Never insult, shame, threaten or pressure a student.</li>
        <li>Keep to the times you agree. Tell the student early if you have to change one.</li>
        <li>
          Say when you do not know something. Do not promise a JAMB score or a university place.
        </li>
      </ul>

      <h2>Money and gifts</h2>
      <ul>
        <li>Never ask a student or their family for money, airtime, data or gifts.</li>
        <li>Never sell a student lessons, books, exam answers or any other service.</li>
        <li>Never offer help in return for anything.</li>
      </ul>

      <h2>Keeping students safe</h2>
      <ul>
        <li>
          Mentor only on this website and in the classes it lists. Do not move to private calls,
          WhatsApp or social media.
        </li>
        <li>Do not ask for, or give, private phone numbers, home addresses or social media.</li>
        <li>Never arrange to meet a student alone.</li>
        <li>
          Never have, or try to start, a romantic or sexual relationship with a student. Never send
          or ask for sexual words or pictures.
        </li>
        <li>Do not ask a student to keep anything between you a secret.</li>
        <li>Do not take, save or share pictures or recordings of students.</li>
        <li>Never ask for a student’s password, JAMB PIN or registration details.</li>
      </ul>

      <h2>If you are worried about a student</h2>
      <ul>
        <li>
          Listen calmly. Do not promise to keep it a secret, and do not investigate it yourself.
        </li>
        <li>
          Tell us the same day through our <Link to="/contact">Contact page</Link>, or use the
          report button in a live class or quiz. Write down what the student said, in their own
          words.
        </li>
        <li>Tell us in the same way if another adult here breaks these rules.</li>
      </ul>

      <h2>Privacy</h2>
      <ul>
        <li>
          Use what you know about a student only to help them study. Do not share it with anyone
          else.
        </li>
        <li>
          Authorised administrators may review conversations on this website to keep students safe.
        </li>
      </ul>

      <h2>If you break these rules</h2>
      <p>
        We may pause or close your account straight away. If a student may have been harmed, we may
        tell their parent or guardian, their school or the authorities.
      </p>
    </TextPage>
  );
}
