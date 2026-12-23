import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { buttonClass } from "@/components/site/buttons";
import { Loading } from "@/components/study/StudyPage";
import { isApproved } from "@/lib/account/review";
import { useAccount } from "@/lib/account/use-account";
import { useOnline } from "@/lib/app/use-app";
import { site } from "@/lib/site";
import { useStudy, type StudyState } from "@/lib/study/store";
import { DAILY_LIMIT } from "@/lib/tutor/schema";
import { tutorSubjects } from "@/lib/tutor/topics";

import { LessonView } from "./LessonView";
import { TroubleNote } from "./problems";
import { StartLesson } from "./StartLesson";

type Asked = {
  subject?: string | undefined;
  topic?: string | undefined;
  onStarted?: (() => void) | undefined;
};

/** The whole tutor, shown on its own page. */
export function TutorRoom(asked: Asked) {
  const study = useStudy();
  return (
    <>
      <div className="mb-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="max-w-2xl font-medium">
          This tutor is an AI and can make mistakes. Check important answers with your notes,
          teacher or mentor.
        </p>
        <Link
          to="/my-notes"
          className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4"
        >
          My Notes{study?.notes.length ? ` (${study.notes.length})` : ""}
        </Link>
      </div>
      {study ? <Tutor study={study} {...asked} /> : <Loading />}
    </>
  );
}

function Gate({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="max-w-2xl">
      <h2 className="text-2xl font-bold md:text-3xl">{title}</h2>
      <div className="mt-3 grid justify-items-start gap-5 text-lg">{children}</div>
    </div>
  );
}

function Tutor({ study, subject, topic, onStarted }: Asked & { study: StudyState }) {
  const account = useAccount();
  const online = useOnline();
  const { lesson } = study;
  // A link from the study plan or a marked test asks for a new topic, even mid-lesson.
  const asked = topic !== undefined && topic !== lesson?.topic;
  const showLesson = lesson !== null && !asked;

  if (!online) {
    return (
      <div className="grid gap-10">
        <TroubleNote trouble="offline" />
        {showLesson ? <LessonView lesson={lesson} /> : null}
      </div>
    );
  }
  const tutor = showLesson ? (
    <LessonView key={lesson.id} lesson={lesson} />
  ) : (
    <StartLesson
      key={`${subject}|${topic}`}
      subject={tutorSubjects.find((name) => name === subject)}
      topic={topic}
      onStarted={() => {
        onStarted?.();
        window.scrollTo(0, 0);
      }}
    />
  );
  switch (account.status) {
    case "loading":
      return <Loading />;
    case "signed-out":
      return (
        <Gate title="Log in to use the tutor">
          <p>
            You need a free student account. You can ask the tutor up to {DAILY_LIMIT} times a day.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/join" className={buttonClass("cta")}>
              {site.joinLabel}
            </Link>
            <Link to="/login" className={buttonClass("outline")}>
              {site.loginLabel}
            </Link>
          </div>
        </Gate>
      );
    case "unreachable":
      return (
        <Gate title="We could not load your account">
          <p>Check your connection, then try again.</p>
          <button type="button" className={buttonClass("cta")} onClick={account.retry}>
            Try again
          </button>
        </Gate>
      );
    case "school":
      return (
        <Gate title="The tutor is for students">
          <p>You are logged in with a school account.</p>
        </Gate>
      );
    case "new":
      if (account.admin) {
        if (account.suspended) return <TroubleNote trouble="suspended" />;
        return (
          <>
            <p className="mb-8 max-w-2xl rounded-2xl bg-tint px-5 py-4">
              You are logged in as an administrator. This is what students see, with the same limit
              of {DAILY_LIMIT} questions a day.
            </p>
            {tutor}
          </>
        );
      }
      return (
        <Gate title="Finish your account">
          <p>Tell us your subjects and exam year, and then you can start.</p>
          <Link to="/account" className={buttonClass("cta")}>
            Finish my account
          </Link>
        </Gate>
      );
    case "mentor":
      return (
        <Gate title="The tutor is for students">
          <p>You are logged in with a mentor account.</p>
        </Gate>
      );
    case "student":
      if (account.suspended) return <TroubleNote trouble="suspended" />;
      if (!isApproved(account.student)) return <TroubleNote trouble="review" />;
      if (account.student.consent_status === "pending") return <TroubleNote trouble="consent" />;
      return tutor;
  }
}
