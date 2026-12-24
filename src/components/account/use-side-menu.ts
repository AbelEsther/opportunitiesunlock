import { useRouterState } from "@tanstack/react-router";

import type { SideGroup, SideMenuProps } from "@/components/site/SideMenu";
import { adminPages } from "@/lib/account/admin-pages";
import { adminSections } from "@/lib/account/admin-sections";
import { useWaiting, type Waiting } from "@/lib/account/admin-waiting";
import { dashboardSections } from "@/lib/account/dashboard-sections";
import { useIncoming } from "@/lib/account/links";
import { canTeach, isBehind, usePlans } from "@/lib/account/mentor-plans";
import { unreadChats, useChats } from "@/lib/account/chats";
import { unreadIn, useMyMessages } from "@/lib/account/messages";
import { useAdminAccess } from "@/lib/account/security";
import { useMySchool } from "@/lib/account/school";
import { useAccount } from "@/lib/account/use-account";
import { site } from "@/lib/site";

const studentGroups = (unread: number): SideGroup[] => [
  {
    name: "My account",
    items: [
      { section: "overview", label: "Overview" },
      { section: "profile", label: "Profile" },
      { section: "mentor", label: "My mentor" },
      { section: "school", label: "My school" },
      { section: "messages", label: "Messages", count: unread },
    ],
  },
  {
    name: "Study",
    items: [
      { to: "/study-plan", label: site.planLabel },
      { to: "/practice", label: site.practiceLabel },
      { to: "/my-progress", label: site.progressLabel },
      { to: "/game-room", label: site.gamesLabel },
      { to: "/study-tutor", label: site.tutorLabel },
      { to: "/my-notes", label: "My Notes" },
    ],
  },
  {
    name: "Live",
    items: [
      { to: "/live-classes", label: site.classesLabel },
      { to: "/live-quizzes", label: site.liveQuizzesLabel },
    ],
  },
];

const mentorGroups = (teaches: boolean, waiting: number, unread: number): SideGroup[] => [
  {
    name: "My account",
    items: [
      { section: "overview", label: "Overview" },
      ...(teaches ? [{ section: "students", label: "My students", count: waiting }] : []),
      ...(teaches ? [{ section: "plans", label: site.studentPlansLabel }] : []),
      ...(teaches ? [{ section: "ask", label: "Ask for students" }] : []),
      { section: "messages", label: "Messages", count: unread },
      { section: "details", label: "My details" },
    ],
  },
  ...(teaches
    ? [
        {
          name: "Teach",
          items: [
            { section: "schedule", label: "Schedule a class" },
            { to: "/live-classes", label: "My classes" },
            { section: "quiz", label: "Create a live quiz" },
            { to: "/live-quizzes", label: "My quizzes" },
            { section: "game", label: site.gamesLabel },
          ],
        } satisfies SideGroup,
      ]
    : []),
];

const adminGroups = (waiting: Waiting, owner: boolean): SideGroup[] => [
  {
    items: adminPages.map(({ label, parts }) => {
      const mine = parts.filter((part) => owner || !part.owner);
      return {
        label,
        section: parts[0].section,
        holds: mine.map(({ section }) => section),
        count: mine.reduce((sum, { section }) => sum + (waiting[section] ?? 0), 0),
      };
    }),
  },
];

/** For an administrator who mentors too. They set up classes and read messages on the admin pages. */
const mentoringGroups = (waiting: number): SideGroup[] => [
  {
    name: "My mentoring",
    items: [
      { section: "overview", label: "Overview" },
      { section: "students", label: "My students", count: waiting },
      { section: "plans", label: site.studentPlansLabel },
    ],
  },
  { name: "Administrator", items: [{ to: "/admin", label: "Back to the admin pages" }] },
];

/** One class, quiz or game. A student may be in the middle of the last two, so they get no side bar. */
const isLiveItem = (path: string, student: boolean) =>
  path.startsWith("/live-classes/") ||
  (!student &&
    (path.startsWith("/live-quizzes/") ||
      path.startsWith("/game-room/with/") ||
      path.startsWith("/game-room/competition/")));

/**
 * The side bar for the person who is logged in, on their dashboard and on every page it opens.
 * Null on other pages, and during tests, so that nothing pulls a student away.
 */
export function useSideMenu(): SideMenuProps | null {
  const account = useAccount();
  const path = useRouterState({
    select: ({ location }) => location.pathname.replace(/(.)\/$/, "$1"),
  });
  const section = useRouterState({
    select: ({ location }) => (location.search as { section?: string }).section,
  });
  const admin = account.status === "new" && account.admin && !account.suspended;
  const beside = admin ? account.mentor : null;
  const mentor = account.status === "mentor" && !account.suspended ? account.mentor : null;
  const mentorId = mentor?.user_id ?? "";
  const school = useMySchool(mentorId, mentor !== null);
  const teaches = mentor !== null && !school.isPending && canTeach(mentor, school.data);
  const helps = beside?.user_id ?? mentorId;
  const plans = usePlans(helps, teaches || beside !== null);
  const asking = useIncoming(helps, teaches || beside !== null);
  const behind = (plans.data?.filter(isBehind).length ?? 0) + (asking.data?.length ?? 0);
  const memberId =
    account.status === "student" && !account.suspended ? account.student.user_id : mentorId;
  const unread = unreadIn(useMyMessages(memberId).data) + unreadChats(useChats(memberId).data);
  const access = useAdminAccess(admin).data;
  const waiting = useWaiting(admin, "email" in account ? account.email : "visitor");

  const has = (groups: SideGroup[]) =>
    groups.some(({ items }) => items.some((item) => "to" in item && item.to === path));
  const onLive = isLiveItem(path, account.status === "student");

  if (beside && path === "/dashboard") {
    const parts = ["students", "plans"];
    return {
      title: "Mentoring menu",
      base: "/dashboard",
      current: parts.find((name) => name === section) ?? "overview",
      groups: mentoringGroups(behind),
    };
  }
  if (admin) {
    if (path !== "/admin" && path !== "/settings" && !onLive) return null;
    const current = adminSections.find((name) => name === section) ?? "overview";
    return {
      title: "Admin menu",
      base: "/admin",
      current: path === "/admin" ? current : null,
      groups: [
        ...adminGroups(waiting, access?.super === true),
        ...(beside ? [{ items: [{ to: "/dashboard" as const, label: "My mentoring" }] }] : []),
      ],
    };
  }
  const student = account.status === "student" && !account.suspended;
  if (!student && !mentor) return null;
  const groups = student ? studentGroups(unread) : mentorGroups(teaches, behind, unread);
  if (path !== "/dashboard" && path !== "/settings" && !onLive && !has(groups)) return null;
  const asked = dashboardSections.find((name) => name === section);
  // An address for a part this person does not have opens the overview.
  const known = groups.some(({ items }) =>
    items.some((item) => "section" in item && item.section === asked),
  );
  return {
    title: student ? "Student menu" : "Mentor menu",
    base: "/dashboard",
    current:
      path === "/settings"
        ? student
          ? "profile"
          : "details"
        : path !== "/dashboard"
          ? null
          : known && asked
            ? asked
            : "overview",
    groups,
  };
}
