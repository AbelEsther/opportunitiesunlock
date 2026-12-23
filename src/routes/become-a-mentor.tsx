import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { MentorApplication } from "@/components/account/MentorApplication";
import { TeacherJoin } from "@/components/account/TeacherJoin";
import { buttonClass } from "@/components/site/buttons";
import { Loading, StudyPage } from "@/components/study/StudyPage";
import { useAccount } from "@/lib/account/use-account";
import { site } from "@/lib/site";

const title = `Apply to be a mentor | ${site.name}`;
const description = "Help a student in Nigeria prepare for JAMB. Apply to be a mentor.";

export const Route = createFileRoute("/become-a-mentor")({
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
  component: MentorPage,
});

function MentorPage() {
  return (
    <StudyPage
      title={site.mentorLabel}
      intro="Look at a student’s progress each week, tell them what to work on next, and keep them going. We review every application before linking anyone with a student."
    >
      <Body />
    </StudyPage>
  );
}

function Choose() {
  const [teacher, setTeacher] = useState(false);
  return (
    <>
      <div className="mb-10 max-w-2xl rounded-2xl bg-tint p-5">
        <h2 className="text-xl font-bold">Has your school given you a teacher code?</h2>
        <p className="mt-1">
          {teacher
            ? "Enter it below, and your school will approve you."
            : "You do not need this application. Join your school instead."}
        </p>
        <button
          type="button"
          className={buttonClass("outline", "mt-4 bg-background")}
          onClick={() => setTeacher(!teacher)}
        >
          {teacher ? "I have no code" : "I have a code"}
        </button>
      </div>
      {teacher ? <TeacherJoin /> : <MentorApplication />}
    </>
  );
}

function Body() {
  const account = useAccount();
  switch (account.status) {
    case "loading":
      return <Loading />;
    case "unreachable":
      return (
        <div>
          <p className="text-lg">We could not load your account. Check your connection.</p>
          <button type="button" className={buttonClass("cta", "mt-6")} onClick={account.retry}>
            Try again
          </button>
        </div>
      );
    case "signed-out":
      return (
        <div>
          <p className="max-w-2xl text-lg">
            You need an account first, so that we can tell you the result. It takes a minute.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/join" search={{ as: "mentor" }} className={buttonClass("cta")}>
              Create an account
            </Link>
            <Link to="/login" search={{ as: "mentor" }} className={buttonClass("outline")}>
              {site.loginLabel}
            </Link>
          </div>
        </div>
      );
    case "student":
      return (
        <p className="max-w-2xl text-lg">
          You are logged in as a student. To apply as a mentor, log out and create an account with a
          different email.
        </p>
      );
    case "mentor":
      return (
        <div>
          <p className="text-lg">We have your application.</p>
          <Link to="/account" className={buttonClass("cta", "mt-6")}>
            See your account
          </Link>
        </div>
      );
    case "school":
      return (
        <p className="max-w-2xl text-lg">
          You are logged in as a school. To apply as a mentor, log out and create an account with a
          different email.
        </p>
      );
    case "new":
      return account.admin ? (
        <p className="max-w-2xl text-lg">
          You are logged in as an administrator. To apply as a mentor, use a different email.
        </p>
      ) : (
        <Choose />
      );
  }
}
