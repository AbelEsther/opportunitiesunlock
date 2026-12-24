import { createFileRoute, Link } from "@tanstack/react-router";

import { TextPage } from "@/components/site/TextPage";
import { site } from "@/lib/site";

const title = `Privacy | ${site.name}`;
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
    <TextPage title="Privacy" note="Last updated 24 December 2026.">
      <p>
        {site.name} is run by {site.owner}. This page explains what it saves about you, why, and
        what you can do about it.
      </p>

      <h2>What stays on your device</h2>
      <p>
        Your saved notes and open tutor lesson are kept only in your own browser, on your own
        device. If you do not log in, so are your study times, answers, scores and study plan. We do
        not receive them, and neither does a mentor.
      </p>
      <p>
        If you are not logged in, you can delete your work with the “Delete my saved work” button on
        the <Link to="/practice">Practice page</Link>, after you have a score. Anyone who uses the
        same browser can see your work, so delete it when you finish on a shared device. When you
        log out, a copy of your work stays hidden in the browser for the next time you log in.
      </p>

      <h2>What we save when you create an account</h2>
      <ul>
        <li>
          <strong>Students:</strong> name, email address, state, JAMB subjects, exam year and
          whether you are 18 or over, which we work out from your age. We also count how many times
          you use the tutor each day, and keep any accessibility choices you make. If you add a
          picture of yourself, only you see it.
        </li>
        <li>
          <strong>Students’ study progress:</strong> while you are logged in as a student, we save
          your study times, study plan, test answers and scores to your account, so that they are
          there on any device. If you have a linked mentor, they can see your study plan and
          calendar, your scores, your weak topics and how many study sessions you have done. They
          cannot change any of it. You cannot change or delete a score, but you can ask us to delete
          your information.
        </li>
        <li>
          <strong>Students under 18:</strong> a parent or guardian’s name and email address, so that
          we can ask for their consent.
        </li>
        <li>
          <strong>Mentors:</strong> name, email address, country, state, time zone, photo, bio,
          subjects, education, current role, experience, availability, how long you would like to
          mentor, how you would support a student, any CV you add, and when you agreed to our{" "}
          <Link to="/mentor-code">mentor code of conduct</Link>. If we approve you, students can see
          only your name, photo, subjects and bio. Only our administrators can see the rest. If you
          mentor with your school, it can see your name, email address, subjects and how long you
          would like to mentor.
        </li>
        <li>
          <strong>Everyone who joins:</strong> your age, your gender (you can choose not to say),
          your WhatsApp number and any social media links you add. Students can leave out the
          WhatsApp number, and social media is optional for everyone. Only you and our
          administrators can see these. Your mentor, your school and other students cannot. You can
          change them on your Profile page. Students can also change their own name, state, subjects
          and exam year. Our administrators can correct details for students and mentors, and a
          school’s admins can correct them in their own school. We tell the person when someone else
          changes their details, and we record that it happened.
        </li>
        <li>
          <strong>Support and results:</strong> our administrators can see who has not studied for a
          week, missed a class or live quiz, or scored lower than before, so that they can offer
          help. They keep notes of when they contacted someone. If you tell us you were admitted, we
          record the university, course and year. Reports we give to partners have totals only, and
          never your name or contact details.
        </li>
        <li>
          <strong>Finding each other:</strong> logged-in students can search for a school by name,
          and for an approved mentor in their own group. They see the mentor’s name, photo, subjects
          and bio. If a student asks for a mentor, an administrator of their group checks it first.
          Then the mentor sees the name they like to be called, their subjects and exam year. If
          they ask to join a school, the school sees their full name, subjects and exam year.
        </li>
        <li>
          <strong>Your number:</strong> each student and approved mentor gets a number, such as 001.
          You, our administrators, your linked mentor and your school can see it.
        </li>
        <li>
          <strong>Schools:</strong> the school’s name, town and state, and the name, role, phone
          number and email address of the person who set up the account. We also keep the school’s
          address, official phone number, website and approval number if given, and which
          administrator checked it. A school can also give us a list of its teachers’ names, email
          addresses and subjects, so that they can join it.
        </li>
      </ul>
      <p>
        We use this to run your account, match students with mentors and keep students safe. We will
        not sell it or use it for advertising.
      </p>

      <h2>The {site.tutorLabel}</h2>
      <ul>
        <li>
          The tutor is an AI. Your topic, your questions and the text from any material you add are
          sent through Lovable to OpenAI, which writes the answer. We do not send your name or
          email.
        </li>
        <li>
          We do not keep your files or your conversations with the tutor. Our administrators, and
          your linked mentor, can see how often and when you used it, and your scores in tutor
          quizzes, but not what you asked. PDF, Word and PowerPoint files are read on your device,
          and only their text is sent. A photo, or a page of a scanned file that you choose, is sent
          once so that it can be read.
        </li>
        <li>
          OpenAI and Lovable may keep what is sent for a short time under their own rules, for
          example to prevent misuse. Do not include personal information.
        </li>
        <li>
          You can delete your material with “Delete my material” in a lesson, or by starting another
          topic.
        </li>
      </ul>

      <h2>Live classes and live quizzes</h2>
      <ul>
        <li>
          If you take part, we save when you joined a class, the questions you send, your ratings,
          your quiz answers and scores, any nickname you choose, and any concern you report.
        </li>
        <li>
          The host of a class or quiz can see these with your first name. Your linked mentor can see
          your attendance and quiz scores. Only administrators can see a concern you report. If you
          ask for a class, administrators see your name, email and school.
        </li>
        <li>
          In a live quiz, other students can see only a leaderboard nickname, and only if you choose
          to appear. After a quiz they also see the average and highest scores, without names.
        </li>
        <li>
          <strong>Games:</strong> you play under a nickname and picture that you build from our
          lists. If you play ranked, your nickname, picture, scores and XP appear on leaderboards
          that students from every school can see. They never show your name, email or phone number.
          A student who already knows your full name or student number can invite you to a duel, but
          is never shown your details. In a Team Quest, the members of your team see your nickname
          and what you added each week, and your team’s name and score appear on the team
          leaderboard. “Just practise” games do not appear. We save your answers and scores. Our
          administrators can see who is behind each nickname, and mentors and school admins can see
          it for students in their own group.
        </li>
        <li>
          Classes run on Google Meet or Zoom. They receive the name you join with, and your voice or
          video if you turn them on, under their own rules. We tell you before you join if a class
          will be recorded.
        </li>
      </ul>

      <h2>Messages you send us</h2>
      <p>
        If you use the form on our <Link to="/contact">Contact page</Link>, we save your message,
        what it is about, any pictures you attach, and your email address. If you have an account,
        we answer you in Messages on your dashboard, and we save the answers and anything you write
        back. If you do not, we answer you by email. If you join later with the same email, your
        message moves into your account, unless it is a concern about a person. Only you and our
        administrators can see these. We remove hidden details, such as where a photo was taken,
        before a picture is sent. To stop spam, we also keep a scrambled version of your internet
        address, and of your email address, for a few hours.
      </p>

      <h2>Other companies</h2>
      <p>
        Lovable hosts this website and our accounts, and our lettering comes from Google Fonts. Like
        most websites, opening a page sends them technical details such as your internet address and
        browser type.
      </p>

      <h2>Who can see your account</h2>
      <ul>
        <li>You can see your own information.</li>
        <li>
          A mentor will see only the students linked to them, and never a parent or guardian’s
          contact details, your files or your conversations with the tutor.
        </li>
        <li>
          If you join with your school’s code, your school can see your name, subjects, exam year,
          teacher and whether we have any consent you need. It cannot see your parent or guardian’s
          contact details. You can leave the school from your dashboard.
        </li>
        <li>
          <strong>Groups:</strong> everyone belongs to one group: their school, their organisation
          or {site.owner}. People in your group can find you to send a message. They see the name
          you like to be called and your student number, or a mentor’s full name. People in other
          groups cannot.
        </li>
        <li>
          <strong>Chats:</strong> we save the messages you send. The person you write to can read
          them, and so can authorised administrators of {site.owner}, to keep students safe. Each
          time an administrator opens a chat between other people, it is recorded. If you are in a
          school or organisation, its admins can also read chats written while you are in that
          group. This is recorded too. They cannot read your chats with {site.owner}, or reports you
          send us.
        </li>
        <li>Every administrator must use a second step to log in. Nobody can see your password.</li>
        <li>
          <strong>Activity log:</strong> we keep a record of important changes, such as who joined a
          group, who was given which mentor, and who set up a class, quiz or competition. It also
          shows each time an administrator opens a safeguarding concern. Students and mentors are
          shown by number. Nobody can change or delete it. Only {site.owner} administrators can read
          it. If a school or organisation asks, we may show its admins the part about their own
          group, without messages or safety concerns.
        </li>
        <li>
          Our administrators can see what they need to run the programme and keep it safe. They can
          also move you to a school or organisation. Its admins can then see your full name, number,
          subjects, exam year and mentor.
        </li>
      </ul>

      <h2>If you are under 18</h2>
      <p>
        We need consent from a parent or guardian before you can use the {site.tutorLabel}, be
        linked with a mentor or message other people. We record the date we received it. They can
        withdraw it at any time by contacting us, and we will then pause your account.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep your account information while your account is open. We delete it 5 years after you
        close your account or stop using it. This includes our dated record of a parent or
        guardian’s consent. You can ask us to delete your information sooner.
      </p>

      <h2>Your choices</h2>
      <p>
        You can ask for a copy of your information, ask us to correct it, or ask us to delete it. To
        ask, use our <Link to="/contact">Contact page</Link>.
      </p>

      <h2>Changes to this page</h2>
      <p>We will update this page whenever we change what we save or who receives it.</p>
    </TextPage>
  );
}
