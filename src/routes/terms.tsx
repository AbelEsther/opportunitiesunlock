import { createFileRoute, Link } from "@tanstack/react-router";

import { TextPage } from "@/components/site/TextPage";
import { site } from "@/lib/site";

const title = `Terms | ${site.name}`;
const description = "The rules for using the site, for students and for mentors.";

export const Route = createFileRoute("/terms")({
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
  component: TermsPage,
});

function TermsPage() {
  return (
    <TextPage title="Terms" note="Last updated 23 December 2026.">
      <p>By using this website, you agree to these terms.</p>

      <h2>What we offer</h2>
      <p>
        {site.name} offers practice questions, study plans and mentoring to help students prepare
        for JAMB. {site.independence}
      </p>
      <p>
        It is free for students. Schools pay to use it with their own students and teachers, on
        terms we agree with each school.
      </p>

      <h2>What we cannot promise</h2>
      <ul>
        <li>We cannot promise a particular JAMB score or a place at a university.</li>
        <li>Our readiness test is an estimate. It is not a JAMB score.</li>
        <li>
          Some questions come from past JAMB papers, and we wrote the rest. We are not connected
          with JAMB. Questions or answers may contain mistakes, so check anything important with
          your textbook, your teacher or the{" "}
          <a href={site.syllabusUrl} target="_blank" rel="noreferrer">
            official JAMB syllabus
          </a>
          .
        </li>
        <li>
          The {site.tutorLabel} is an AI and can make mistakes. Do not rely on it alone for anything
          important.
        </li>
      </ul>

      <h2>Using the site fairly</h2>
      <ul>
        <li>Use the site for your own study, or to support a student.</li>
        <li>Give true information about yourself, including your age.</li>
        <li>
          Register a school only if you are its owner, principal, vice principal or administrator,
          with permission to do so.
        </li>
        <li>Do not share your password or use another person’s account.</li>
        <li>Do not copy our questions to sell or publish them.</li>
        <li>Do not try to damage the site or see other people’s information.</li>
      </ul>

      <h2>Mentors and students</h2>
      <p>
        These rules apply to all mentoring here. Mentors also follow our{" "}
        <Link to="/mentor-code">code of conduct and safeguarding guidelines</Link>.
      </p>
      <ul>
        <li>
          We review every new student, mentor and school. We can refuse an account, and we may tell
          you why.
        </li>
        <li>We review every mentor’s application before linking them with a student.</li>
        <li>Mentors and students must treat each other with respect.</li>
        <li>Mentors must not ask students for money, gifts or private contact details.</li>
        <li>Mentors must not ask for a student’s JAMB password or PIN.</li>
        <li>
          Play games fairly. One account each, no help from others in a ranked game, and no programs
          that play for you. We can remove a score or hide a nickname that breaks this.
        </li>
        <li>Mentoring must stay on this website, where we can keep it safe.</li>
        <li>
          You can message people in your own group. Do not send phone numbers, emails, links, or
          anything unkind or sexual. Administrators, and the admins of your school or organisation
          if you are in one, can read chats to keep students safe. You can stop or report a chat at
          any time.
        </li>
      </ul>

      <h2>If someone breaks these terms</h2>
      <p>
        We may suspend or close an account to protect other people. If you are worried about
        someone’s behaviour, tell us through our <Link to="/contact">Contact page</Link>.
      </p>

      <h2>Changes to these terms</h2>
      <p>We will show the date of the latest version at the top of this page.</p>
    </TextPage>
  );
}
