import { createFileRoute, Link } from "@tanstack/react-router";
import { Printer } from "lucide-react";

import { buttonClass } from "@/components/site/buttons";
import { OfficialLink } from "@/components/site/OfficialLink";
import { TextPage } from "@/components/site/TextPage";
import { site } from "@/lib/site";

const title = `Exam-day guide | ${site.name}`;
const description = "What to do before and on your JAMB exam day, with a checklist to print.";

export const Route = createFileRoute("/exam-day")({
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
  component: ExamDay,
});

const checklist = [
  "I have my printed JAMB exam slip, and a copy to keep",
  "I know my exam date, time and centre",
  "I have visited the centre, or know how to get there",
  "I have planned my transport and a second way to get there",
  "I know when I need to leave home",
  "I have read JAMB’s latest list of what I can bring",
  "I will leave my watch, phone, electronic devices, pens and bag at home",
  "Someone at home knows where I am going",
  "I have eaten and slept well",
] as const;

function ExamDay() {
  return (
    <TextPage title="Exam-day guide">
      <p className="print:hidden">
        A calm day starts before the day itself. Use this guide in the last week, and print the
        checklist at the end.
      </p>
      <div className="contents print:hidden">
        <h2>The week before</h2>
        <ul>
          <li>
            Print your exam slip from JAMB’s website and check your name, date, time and centre.
          </li>
          <li>Find your centre. If you can, travel there once at the same time of day.</li>
          <li>
            Take a full <Link to="/mock-exam">mock exam</Link>, with the clock running.
          </li>
          <li>Go over your weak topics lightly. Do not start new ones.</li>
        </ul>

        <h2>The night before</h2>
        <ul>
          <li>Put your slip and your clothes where you can see them.</li>
          <li>Set two alarms, or ask someone to wake you.</li>
          <li>Stop studying early and sleep. Rest will help you more than one more hour.</li>
        </ul>

        <h2>What to bring</h2>
        <ul>
          <li>
            <strong>Your printed JAMB exam slip.</strong> You need it to enter the exam. Keep a copy
            too, in case you need to look something up later.
          </li>
        </ul>
        <p>Read your slip carefully, in case JAMB asks you to bring anything else.</p>

        <h2>What not to bring</h2>
        <p>Do not bring any of these to the examination centre:</p>
        <ul>
          <li>
            <strong>Wristwatch</strong>
          </li>
          <li>
            <strong>Mobile phone</strong>
          </li>
          <li>
            <strong>Electronic devices</strong>, such as calculators, earpieces, cameras, storage
            devices, smart glasses and smart rings
          </li>
          <li>
            <strong>Pen or biro</strong>
          </li>
          <li>
            <strong>Bag</strong>
          </li>
        </ul>
        <p>
          Lists published for 2026 also included books and paper, jewellery, bank cards and purses.
          Leave those at home too.
        </p>
        <p>
          Check the current rules on{" "}
          <OfficialLink href="https://www.jamb.gov.ng">JAMB’s website</OfficialLink> in the week of
          your exam. If you use glasses, a hearing aid, medicine or anything else you need for your
          health, ask JAMB about it well before the day.
        </p>

        <h2>Rules to know</h2>
        <ul>
          <li>
            <strong>Fingerprint check:</strong> it is compulsory at the centre.
          </li>
          <li>
            <strong>Missing your exam:</strong> if you do not sit it on the date, at the time and at
            the centre on your slip, you will be marked absent and lose the right to sit it.
          </li>
          <li>
            <strong>Subjects:</strong> you cannot change your subjects at the centre. If one is
            wrong on your slip, contact JAMB before the day.
          </li>
        </ul>

        <h2>At the centre</h2>
        <ul>
          <li>Arrive early. Follow the arrival time on your slip.</li>
          <li>Officials will check your slip and your fingerprint before you go in.</li>
          <li>If the fingerprint check does not work, tell an official at once. Do not leave.</li>
          <li>Sit where you are told and wait for instructions.</li>
        </ul>

        <h2>How the computer test works</h2>
        <p>
          You have <strong>2 hours for 180 questions</strong>: 60 in Use of English and 40 in each
          of your other three subjects. You can move between subjects.
        </p>
        <p>You can use these keys instead of the mouse:</p>
        <ul>
          <li>
            <strong>A, B, C, D</strong> choose an answer.
          </li>
          <li>
            <strong>N</strong> goes to the next question and <strong>P</strong> to the previous one.
          </li>
          <li>
            <strong>S</strong> submits. Press it only when you have finished everything.
          </li>
          <li>
            <strong>R</strong> takes you back if you pressed S by mistake.
          </li>
        </ul>
        <p>Read the instructions on the screen first, in case anything has changed.</p>

        <h2>Managing your time</h2>
        <ul>
          <li>You have about 40 seconds for each question.</li>
          <li>Answer the ones you know first. Come back to the hard ones.</li>
          <li>As a guide, spend about 40 minutes on English and 27 on each other subject.</li>
          <li>Keep the last few minutes to check for questions you missed.</li>
        </ul>

        <h2>Staying calm</h2>
        <ul>
          <li>If your mind goes blank, breathe out slowly, then move to an easier question.</li>
          <li>If your computer has a problem, raise your hand straight away.</li>
          <li>Do not worry about how fast other people are working.</li>
          <li>One hard question is only one question.</li>
        </ul>
      </div>

      <h2>Your checklist</h2>
      <ul className="!list-none !pl-0">
        {checklist.map((item) => (
          <li key={item}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input type="checkbox" className="size-6 shrink-0 accent-primary" />
              {item}
            </label>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-3 print:hidden">
        <button type="button" className={buttonClass("cta")} onClick={() => window.print()}>
          <Printer className="size-5" aria-hidden="true" />
          Print the checklist
        </button>
      </div>
      <p className="print:hidden">
        See <Link to="/key-dates">key dates</Link>, or read what happens{" "}
        <Link to="/after-jamb">after JAMB</Link>.
      </p>
    </TextPage>
  );
}
