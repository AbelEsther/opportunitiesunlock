import { createFileRoute, Link } from "@tanstack/react-router";

import { OfficialLink } from "@/components/site/OfficialLink";
import { TextPage } from "@/components/site/TextPage";

const title = "After JAMB | Opportunities Unlock JAMB Mentorship";
const description =
  "How to check your result, prepare for screening, change your course and follow your admission.";

export const Route = createFileRoute("/after-jamb")({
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
  component: AfterJamb,
});

const jamb = "https://www.jamb.gov.ng";
const efacility = "https://efacility.jamb.gov.ng";

function AfterJamb() {
  return (
    <TextPage
      title="After JAMB"
      note="Checked on 22 December 2026, using the 2026 steps. JAMB may change them for 2027."
    >
      <p>
        The exam is one step, not the last one. Here is what usually comes next, and where to do
        each thing officially.
      </p>
      <div className="rounded-2xl border-2 border-foreground px-5 py-4">
        <p className="font-bold">Protect yourself from fake agents</p>
        <p className="mt-2">
          Nobody can sell you a higher score or a place. Never share your JAMB password or PIN with
          anyone, including a mentor or anyone from {"Opportunities Unlock"}.
        </p>
      </div>

      <h2>Checking your result</h2>
      <ul>
        <li>
          In 2026, candidates sent the word <strong>UTMERESULT</strong> to <strong>55019</strong> or{" "}
          <strong>66019</strong>, from the phone number they used to register. The network charges
          for this.
        </li>
        <li>
          Print your official result slip from{" "}
          <OfficialLink href={efacility}>JAMB e-Facility</OfficialLink> when JAMB opens printing.
          There is a fee. Universities ask for this slip, not the text message.
        </li>
        <li>
          Your score is out of 400, with up to 100 for each subject. A good score depends on the
          course and university, so compare it with their own requirements.
        </li>
      </ul>

      <h2>Post-UTME and screening</h2>
      <ul>
        <li>
          Many universities hold their own test or screening after JAMB. Each one sets its own
          dates, fee and minimum score.
        </li>
        <li>Look on the university’s official website, not on social media, and register early.</li>
        <li>Upload your O’level results to JAMB if they were not there when you registered.</li>
        <li>
          JAMB also agrees national minimum scores each year. Its 2027 policy meeting is planned for
          June or July. Reaching the minimum does not guarantee a place.
        </li>
      </ul>

      <h2>Changing your course or university</h2>
      <ul>
        <li>
          You can ask for a change through{" "}
          <OfficialLink href={efacility}>JAMB e-Facility</OfficialLink> while JAMB has it open.
          There is a fee.
        </li>
        <li>
          Before you pay, check that your four subjects, your O’level results and your score fit the
          new course. Our <Link to="/course-checker">course checker</Link> shows where to look.
        </li>
        <li>Do it before you accept an offer. After that, you may not be able to change.</li>
      </ul>

      <h2>Following your admission</h2>
      <ul>
        <li>
          Offers appear in JAMB’s admissions system, called CAPS. You reach it by logging in to{" "}
          <OfficialLink href={efacility}>JAMB e-Facility</OfficialLink> and choosing to check your
          admission status.
        </li>
        <li>
          If you have an offer you want, accept it there before the deadline, then print your
          admission letter. Read it carefully first, because the course may not be the one you
          chose.
        </li>
        <li>If you are not sure, wait and ask someone you trust before you accept or reject.</li>
      </ul>

      <h2>If your score is lower than you hoped</h2>
      <p>
        This is disappointing, but it does not decide your future. Many people reach university by a
        second route.
      </p>
      <ul>
        <li>Look for the same course at a university with a lower requirement.</li>
        <li>Think about a related course that fits your subjects.</li>
        <li>
          Consider a polytechnic, a college of education or a diploma. Some lead to university later
          through Direct Entry.
        </li>
        <li>
          Take JAMB again next year. Your <Link to="/practice">results here</Link> show which topics
          to start with.
        </li>
      </ul>
      <p>Talk to a teacher, a mentor or your family before you decide.</p>

      <h2>Official websites</h2>
      <ul>
        <li>
          <OfficialLink href={jamb}>JAMB</OfficialLink>
        </li>
        <li>
          <OfficialLink href={efacility}>JAMB e-Facility</OfficialLink>
        </li>
      </ul>
    </TextPage>
  );
}
