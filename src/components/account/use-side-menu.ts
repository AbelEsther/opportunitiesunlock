import { useRouterState } from "@tanstack/react-router";

import type { SideGroup, SideItem, SideMenuProps } from "@/components/site/SideMenu";
import { adminPages } from "@/lib/account/admin-pages";
import { adminSections } from "@/lib/account/admin-sections";
import { useWaiting, type Waiting } from "@/lib/account/admin-waiting";
import { dashboardSections, teachingParts } from "@/lib/account/dashboard-sections";
import { toCheck, useIncoming, useMentorRequests } from "@/lib/account/links";
import { useGroupAsks } from "@/lib/account/mentor-asks";
import { canTeach, isBehind, usePlans } from "@/lib/account/mentor-plans";
import { unreadChats, useChats } from "@/lib/account/chats";
import { unreadIn, useMyMessages } from "@/lib/account/messages";
import { useAdminAccess } from "@/lib/account/security";
import { useMySchool, useSchoolPeople } from "@/lib/account/school";
import { useAccount } from "@/lib/account/use-account";
import { isStudentPage } from "@/lib/account/staff";
import { resourceLinks, site } from "@/lib/site";

/** At the end of everyone’s menu, as in the top menu. */
const resources: SideGroup = {
  name: site.resourcesLabel,
  folds: true,
  items: [...resourceLinks],
};

const studentGroups = (unread: number): SideGroup[] => [
  {
    name: "My account",
    items: [
      { section: "overview", label: "Overview" },
      { section: "profile", label: site.settingsLabel },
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
      ...(teaches ? [{ section: "tutor", label: site.tutorUseLabel }] : []),
      ...(teaches ? [{ section: "ask", label: "Ask for students" }] : []),
      { section: "messages", label: "Messages", count: unread },
      { section: "details", label: site.settingsLabel },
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

const adminGroups = (waiting: Waiting, owner: boolean): SideGroup[] => {
  const pages: SideItem[] = adminPages.map(({ label, parts }) => {
    const mine = parts.filter((part) => owner || !part.owner);
    return {
      label,
      section: parts[0].section,
      holds: mine.map(({ section }) => section),
      count: mine.reduce((sum, { section }) => sum + (waiting[section] ?? 0), 0),
    };
  });
  // Profile comes after Overview, as it does for students.
  return [
    {
      items: [
        ...pages.slice(0, 1),
        { to: "/settings", label: site.settingsLabel },
        ...pages.slice(1),
      ],
    },
  ];
};

/** For the admins of a school or organisation. Before it is switched on, only what they can use. */
const schoolGroups = (
  active: boolean,
  mentors: boolean,
  waiting: { teachers: number; requests: number; unread: number; mine: number },
): SideGroup[] => [
  {
    name: "My group",
    items: [
      { section: "overview", label: "Overview" },
      ...(active
        ? [
            { section: "teachers", label: "Teachers", count: waiting.teachers },
            { section: "members", label: "Students" },
            { section: "requests", label: "Mentor requests", count: waiting.requests },
            {
              section: "schedule",
              holds: teachingParts.map(({ section }) => section),
              label: "Classes and quizzes",
            },
            { section: "game", label: site.gamesLabel },
          ]
        : []),
    ],
  },
  ...(mentors
    ? [
        {
          name: "My mentoring",
          items: [
            { section: "students", label: "Students I mentor", count: waiting.mine },
            { section: "plans", label: site.studentPlansLabel },
            { section: "tutor", label: site.tutorUseLabel },
          ],
        } satisfies SideGroup,
      ]
    : []),
  {
    name: "Messages and account",
    items: [
      { section: "messages", label: "Messages", count: waiting.unread },
      ...(active
        ? [
            { section: "chats", label: "Your group’s chats" },
            { section: "activity", label: "Activity log" },
          ]
        : []),
      { to: "/settings", label: site.settingsLabel },
    ],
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
      { section: "tutor", label: site.tutorUseLabel },
    ],
  },
  { name: "Administrator", items: [{ to: "/admin", label: "Back to the admin pages" }] },
];

/**
 * Pages in the top menu where the side bar stays. Mentors, schools and administrators keep it on all of them,
 * as students do. A student may be in the middle of one quiz or game, so there they get no side bar.
 */
const keepsMenu = (path: string, student: boolean) =>
  path === "/contact" ||
  (student
    ? path.startsWith("/live-classes/")
    : /^\/(live-classes|live-quizzes|game-room|study-tutor|practice)(\/|$)/.test(path) ||
      isStudentPage(path));

/** The button for a page in the top menu that has no line of its own in a staff side menu. */
const staffPart = (path: string) =>
  path.startsWith("/game-room")
    ? "game"
    : path.startsWith("/live-classes")
      ? "schedule"
      : path.startsWith("/live-quizzes")
        ? "quiz"
        : null;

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
  const run = account.status === "school" && !account.suspended ? account.school : null;
  const active = run?.status === "active";
  const mentors = active && account.status === "school" && account.mentor !== null;
  const helps = beside?.user_id ?? (mentors && account.mentor ? account.mentor.user_id : mentorId);
  const plans = usePlans(helps, teaches || mentors || beside !== null);
  const asking = useIncoming(helps, teaches || mentors || beside !== null);
  const behind =
    (plans.data?.filter(isBehind).length ?? 0) +
    (asking.data?.filter(({ for_mentor }) => for_mentor !== false).length ?? 0);
  const owner = run?.owner_id ?? "";
  const people = useSchoolPeople(run?.id ?? "", active).data;
  const checks = useMentorRequests(owner, active).data;
  const asks = useGroupAsks(owner, active).data;
  const memberId =
    account.status === "student" && !account.suspended
      ? account.student.user_id
      : mentorId || owner;
  const unread = unreadIn(useMyMessages(memberId).data) + unreadChats(useChats(memberId).data);
  const access = useAdminAccess(admin).data;
  const waiting = useWaiting(admin, "email" in account ? account.email : "visitor");

  const has = (groups: SideGroup[]) =>
    groups.some(({ items }) => items.some((item) => "to" in item && item.to === path));
  const stays = keepsMenu(path, account.status === "student");

  if (beside && path === "/dashboard") {
    const parts = ["students", "plans", "tutor"];
    return {
      title: "Menu for my mentoring",
      base: "/dashboard",
      current: parts.find((name) => name === section) ?? "overview",
      groups: [...mentoringGroups(behind), resources],
    };
  }
  if (admin) {
    if (path !== "/admin" && path !== "/settings" && !stays && !has([resources])) return null;
    const current = adminSections.find((name) => name === section) ?? "overview";
    return {
      title: "Administrator menu",
      base: "/admin",
      current: path === "/admin" ? current : staffPart(path),
      groups: [
        ...adminGroups(waiting, access?.super === true),
        ...(beside ? [{ items: [{ to: "/dashboard" as const, label: "My mentoring" }] }] : []),
        resources,
      ],
    };
  }
  const student = account.status === "student" && !account.suspended;
  if (!student && !mentor && !run) return null;
  const own = student
    ? studentGroups(unread)
    : run
      ? schoolGroups(active, mentors, {
          teachers: people?.teachers.filter(({ status }) => status === "pending").length ?? 0,
          requests:
            toCheck(checks) + (asks?.filter(({ status }) => status === "pending").length ?? 0),
          unread,
          mine: behind,
        })
      : mentorGroups(teaches, behind, unread);
  const groups = [...own, resources];
  if (path !== "/dashboard" && path !== "/settings" && !stays && !has(groups)) return null;
  const asked = dashboardSections.find((name) => name === section);
  // An address for a part this person does not have opens the overview.
  const known = groups.some(({ items }) =>
    items.some(
      (item) =>
        "section" in item &&
        (item.section === asked || (asked !== undefined && item.holds?.includes(asked))),
    ),
  );
  return {
    title: student
      ? "Student menu"
      : run
        ? run.kind === "organisation"
          ? "Organisation admin menu"
          : "School admin menu"
        : "Mentor menu",
    base: "/dashboard",
    current:
      path === "/settings"
        ? student
          ? "profile"
          : run
            ? null
            : "details"
        : path !== "/dashboard"
          ? // Mentors have their own lines for classes and quizzes.
            student || (mentor && !path.startsWith("/game-room"))
            ? null
            : staffPart(path)
          : known && asked
            ? asked
            : "overview",
    groups,
  };
}
