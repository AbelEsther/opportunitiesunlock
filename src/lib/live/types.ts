export type Audience = "all" | "subject" | "mentees" | "chosen";

export type LiveClass = {
  id: string;
  title: string;
  subject: string;
  topic: string;
  description: string;
  starts_at: string;
  minutes: number;
  audience: Audience;
  by_ou: boolean;
  host_name: string;
  teacher_name: string;
  recorded: boolean;
  cancelled: boolean;
  /** True when this person runs the class: its host, its teacher or an administrator. */
  mine: boolean;
  notes_url: string | null;
  practice_after: boolean;
  quiz_id: string | null;
  /** False until someone adds the meeting link. Missing until docs/database/class-link-and-quiz.sql is applied. */
  has_link?: boolean;
  replay_url: string | null;
  summary: string | null;
  attended: boolean;
  stars: number | null;
  understood: Understood | null;
};

export type Understood = "yes" | "partly" | "no";

/** Only the people who run the class get this. It holds the meeting link. */
export type HostClass = Omit<LiveClass, "mine" | "attended" | "stars" | "understood"> & {
  teacher_id: string | null;
  /** Set when a school or organisation runs it. Missing until docs/database/group-classes.sql is applied. */
  school_id?: string | null;
  meeting_url: string;
  students: string[];
  questions: { name: string; body: string }[];
  attendance: {
    id: string;
    name: string;
    joined_at: string | null;
    attended: boolean;
    /** Missing until docs/database/support-and-reports.sql is applied. */
    excused?: boolean;
    marked?: boolean;
    stars: number | null;
    understood: Understood | null;
  }[];
};

export type LiveQuiz = {
  id: string;
  title: string;
  subject: string;
  minutes: number;
  opens_at: string;
  closes_at: string;
  audience: Audience;
  by_ou: boolean;
  host_name: string;
  status: "draft" | "published" | "paused" | "cancelled";
  count: number;
  mine: boolean;
  taken: number;
  started: boolean;
  finished: boolean;
  /** Null until the quiz closes, and for a student who missed it. */
  right: number | null;
};

export type QuizQuestion = {
  topic: string;
  prompt: string;
  passage: string | null;
  options: string[];
  correct: number;
  why: string;
};

export type HostQuiz = Omit<LiveQuiz, "count" | "mine" | "taken" | "started" | "finished"> & {
  leaderboard: boolean;
  feedback: string | null;
  questions: QuizQuestion[];
  /** Somebody has started, so the questions can no longer change. */
  locked: boolean;
  students: string[];
  results: {
    id: string;
    name: string;
    started: boolean;
    finished: boolean | null;
    right: number | null;
    feedback: string | null;
  }[];
  missed: { q: number; wrong: number; of: number }[];
};

export type Paper = {
  title: string;
  subject: string;
  seconds_left: number;
  finished: boolean;
  answers: (number | null)[];
  questions: { prompt: string; passage: string | null; options: string[] }[];
};

export type QuizResult = {
  title: string;
  subject: string;
  feedback: string | null;
  group_feedback: string | null;
  taken: boolean;
  right: number | null;
  questions:
    | {
        n: number;
        topic: string;
        prompt: string;
        passage: string | null;
        why: string;
        correct: string;
        chosen: string | null;
      }[]
    | null;
  leaderboard: { name: string; right: number; me: boolean }[] | null;
};

export type People = {
  students: { id: string; name: string; subjects: string[] }[];
  mentors: { id: string; name: string; subjects: string[] }[];
};

export type ClassRequest = {
  id: string;
  subject: string;
  topic: string;
  votes: number;
  voted: boolean;
};

export type Notice = { id: string; body: string; link: string | null; created_at: string };

export type Report = {
  id: string;
  kind: "concern" | "question";
  body: string;
  created_at: string;
  question: number | null;
  class_id: string | null;
  quiz_id: string | null;
  about: string | null;
  from: string | null;
};

export type MenteeProgress = {
  id: string;
  classes: { attended: number; total: number };
  quizzes: { title: string; closed: string; of: number; right: number | null }[];
};
