import { site } from "@/lib/site";

import type { AdminSection } from "./admin-sections";

export type AdminPart = { section: AdminSection; label: string; owner?: true };
/**
 * The admin side menu. Each line is one button, and its parts are tabs at the top of that page. Every part
 * keeps its own address, because notifications and older links open it.
 */
export const adminPages: { label: string; parts: [AdminPart, ...AdminPart[]] }[] = [
  { label: "Overview", parts: [{ section: "overview", label: "Overview" }] },
  {
    label: "Classes and quizzes",
    parts: [
      { section: "schedule", label: "Schedule a class" },
      { section: "quiz", label: "Create a live quiz" },
      { section: "reports", label: "Class and quiz reports" },
    ],
  },
  {
    label: site.gamesLabel,
    parts: [
      { section: "game", label: "Set up a game" },
      { section: "players", label: "Game players" },
      { section: "questions", label: "Questions to check", owner: true },
    ],
  },
  {
    label: "Messages",
    parts: [
      { section: "inbox", label: "Messages" },
      { section: "messages", label: "Message report" },
      { section: "chats", label: "Everyone’s chats" },
    ],
  },
  {
    label: "Applications",
    parts: [
      { section: "applications", label: "Applications" },
      { section: "requests", label: "Mentor requests" },
      { section: "consent", label: "Parental consent" },
    ],
  },
  {
    label: "People",
    parts: [
      { section: "students", label: "Students" },
      { section: "mentors", label: "Mentors" },
      { section: "schools", label: "Schools and organisations" },
    ],
  },
  {
    label: "Student support",
    parts: [
      { section: "support", label: "Needs support" },
      { section: "workload", label: "Mentor workload" },
      { section: "followups", label: "Follow-ups" },
    ],
  },
  {
    label: "Reports and impact",
    parts: [
      { section: "impact", label: "Impact" },
      { section: "partner", label: "Partner report" },
      { section: "downloads", label: "Downloads and history" },
      { section: "tutor", label: site.tutorUseLabel },
    ],
  },
  {
    label: "Admins and activity",
    parts: [
      { section: "team", label: "Administrators" },
      { section: "activity", label: "Activity log" },
      { section: "view", label: "View as", owner: true },
    ],
  },
];

/** The parts this administrator may open on the page that holds `section`. */
export const partsWith = (section: AdminSection, owner: boolean) =>
  (
    adminPages.find(({ parts }) => parts.some((part) => part.section === section))?.parts ?? []
  ).filter((part) => owner || !part.owner);
