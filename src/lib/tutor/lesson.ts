import type { Answer, Explanation, LessonInput, Section } from "./schema";

export type QuizQuestion = {
  question: string;
  options: string[];
  correct: number;
  why: string;
};

export type Lesson = Omit<LessonInput, "material"> & {
  id: string;
  /** All the text read from the student's file. Only what is needed is sent with a question. */
  material: { name: string; sections: Section[] } | null;
  explanation: Explanation;
  turns: { question: string; reply: Answer }[];
  quiz: { questions: QuizQuestion[]; answers: (number | null)[]; marked: boolean } | null;
};

export type Note = {
  id: string;
  subject: string;
  topic: string;
  date: string;
  explanation: Explanation;
};
