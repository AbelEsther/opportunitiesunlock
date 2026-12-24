import { useSyncExternalStore } from "react";

import type { Tables } from "@/integrations/supabase/types";

import type { Account } from "./use-account";

/**
 * The Super Admin can look at the site as each type of account. It is a brand-new account that does not exist:
 * every request that would leave the browser is answered here, so nothing is saved and nobody’s records are opened.
 * Anyone who switched this on by hand would see the same empty pages, so it gives no access to anything.
 */
export const views = ["student", "mentor", "school", "organisation", "admin"] as const;
export type View = (typeof views)[number];
/** `by` is the account that is really logged in. */
type Viewing = { as: View; by: string };

const KEY = "unlockjamb-view-as";
const read = (): Viewing | null => {
  if (typeof window === "undefined") return null;
  try {
    const found = JSON.parse(window.sessionStorage.getItem(KEY) ?? "null") as Viewing | null;
    return found && views.includes(found.as) && found.by ? found : null;
  } catch {
    return null;
  }
};
let now = read();
export const viewing = () => now;

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const STUDENT = id(1);
const since = () => new Date().toISOString();

const student = (): Tables<"students"> => ({
  user_id: STUDENT,
  full_name: "New student",
  preferred_name: "Student",
  state: "Lagos",
  subjects: ["Use of English", "Mathematics", "Physics", "Chemistry"],
  exam_year: new Date().getFullYear() + 1,
  is_adult: true,
  consent_status: "not_required",
  consent_recorded_at: null,
  consent_recorded_by: null,
  consent_withdrawn_at: null,
  consent_withdrawn_by: null,
  created_at: since(),
  linked_at: null,
  member_number: null,
  mentor_id: null,
  school_id: null,
  review_note: null,
  review_status: "approved",
  reviewed_at: since(),
  reviewed_by: null,
});
const mentor = (): Tables<"mentors"> => ({
  user_id: id(2),
  full_name: "New mentor",
  subjects: ["Mathematics", "Physics"],
  bio: "",
  experience: "",
  motivation: "",
  status: "approved",
  created_at: since(),
  member_number: null,
  mentor_code: "",
  review_note: null,
  reviewed_at: since(),
  reviewed_by: null,
});
const school = (organisation: boolean): Tables<"schools"> => ({
  id: id(organisation ? 5 : 3),
  owner_id: id(4),
  name: organisation ? "New organisation" : "New school",
  kind: organisation ? "organisation" : "school",
  town: "Ikeja",
  state: "Lagos",
  contact_name: "The main admin",
  contact_role: organisation ? "Director" : "Principal or head teacher",
  phone: "Not added",
  status: "active",
  student_limit: 50,
  teacher_limit: 5,
  student_code: "STUDENT-CODE",
  teacher_code: "TEACHER-CODE",
  address: null,
  approval_number: null,
  check_needed: false,
  created_at: since(),
  declared_at: null,
  rejected_at: null,
  review_note: null,
  school_phone: null,
  website: null,
});

const made: Record<View, () => Account> = {
  student: () => ({
    status: "student",
    email: "student@example.com",
    student: student(),
    applied: null,
    suspended: false,
    admin: false,
  }),
  mentor: () => ({
    status: "mentor",
    email: "mentor@example.com",
    mentor: mentor(),
    suspended: false,
    admin: false,
  }),
  school: () => ({
    status: "school",
    email: "school@example.com",
    school: school(false),
    mentor: null,
    suspended: false,
    admin: false,
  }),
  organisation: () => ({
    status: "school",
    email: "organisation@example.com",
    school: school(true),
    mentor: null,
    suspended: false,
    admin: false,
  }),
  admin: () => ({
    status: "new",
    email: "admin@example.com",
    admin: true,
    suspended: false,
    mentor: null,
  }),
};
let account = now ? made[now.as]() : null;
export const viewedAccount = () => account;

/** What the database says to a brand-new account. A name that is not here counts as a change, and is stopped. */
const none: unknown[] = [];
const answers: Record<string, (view: View) => unknown> = {
  admin_access: () => ({
    super: false,
    offered: false,
    can_claim: false,
    owner_set: true,
    invited_by: null,
    other_type: false,
    two_factor_ok: true,
  }),
  admin_team: () => ({
    admins: [
      {
        id: id(6),
        me: true,
        email: "admin@example.com",
        since: since(),
        super: false,
        offered: false,
        suspended: false,
      },
    ],
    invites: [],
  }),
  admin_class_board: () => ({ classes: [], requests: [] }),
  group_class_board: () => ({ classes: [], requests: [] }),
  admin_players: () => ({ paused: [], players: [] }),
  dashboard_counts: () => [
    { total_students: 0, total_mentors: 0, pending_mentors: 0, consent_waiting: 0 },
  ],
  duel_rooms: () => ({ rooms: [], invites: [] }),
  live_group_people: () => ({ mentors: [], students: [] }),
  live_people: () => ({ mentors: [], students: [] }),
  group_paused: () => ({}),
  school_numbers: () => ({}),
  mentor_times: () => ({}),
  load_progress: () => ({ data: null, version: 0 }),
  my_picture: (view) => ({
    own: false,
    image: null,
    name: view === "admin" ? "New administrator" : null,
  }),
  my_school_admin_invite: () => null,
  my_person_details: () => null,
  waiting_for_mentor: () => ({}),
  admin_mentor_limits: () => ({}),
  admin_outcome: () => null,
  admin_follow_ups: () => ({ admins: [], items: [] }),
  admin_report: () => ({ total: 0, rows: [] }),
  programme_results: () => ({
    numbers: { enrolled: 0, with_mentor: 0, mentors: 0, admitted: 0 },
    by: { gender: {}, state: {}, subject: {} },
  }),
  play_board: (view) => ({
    rows: [],
    enough: view !== "student",
    players: 0,
    week_from: new Date(Date.now() - ((new Date().getUTCDay() + 6) % 7) * 86_400_000).toISOString(),
  }),
  play_my_campus: () => ({}),
  play_my_team: () => null,
  play_team_board: (view) => ({ teams: 0, enough: view !== "student", rows: [] }),
  play_me: () => ({
    best: {},
    left: { best: 3, duel: 3, teaser: 1, mistake: 3, campus: 3, quest: 3 },

    all_xp: 0,
    week_xp: 0,
    paused: [],
    profile: null,
    can_rank: true,
  }),
  school_admin_team: () => ({
    main: "The main admin",
    second: null,
    invited: null,
    i_am_main: true,
    second_email: null,
  }),
  teaser_today: () => ({ item: null, mine: null, streak: 0, yesterday: null }),
};
for (const name of [
  "admin_activity",
  "admin_support",
  "admin_downloads",
  "admin_chats",
  "admin_list_cases",
  "admin_quiz_board",
  "admin_school_checks",
  "chat_contacts",
  "chat_groups",
  "chat_list",
  "game_list",
  "get_my_mentor",
  "get_my_school",
  "group_free_students",
  "group_mentor_asks",
  "group_quiz_board",
  "incoming_link_requests",
  "live_list_classes",
  "live_list_notices",
  "live_list_quizzes",
  "live_list_reports",
  "live_list_requests",
  "live_mentee_progress",
  "log_requests_list",
  "mentor_cards",
  "mentor_plans",
  "mentor_requests",
  "mistake_subjects",
  "my_link_requests",
  "my_mentor_asks",
  "my_messages",
  "play_competitions",
  "play_staff_teams",
  "play_taken_numbers",
  "school_chats",
  "school_list_invites",
  "school_list_students",
  "school_list_teachers",
])
  answers[name] = () => none;

const roleIn: Record<View, string> = {
  student: "student",
  mentor: "mentor",
  school: "school",
  organisation: "school",
  admin: "admin",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Content-Range": "*/0" },
  });

export const VIEW_ONLY = "VIEW_ONLY";
let stops = 0;
/** Things the site does by itself, such as marking a message as read. They are stopped without a word. */
const quiet = /_read_|^read_|save_progress/;

/** The answer to a request while viewing, or null for one that may go out, such as a page or a picture. */
export function answerFor(view: View, address: string, method: string): Response | null {
  const url = new URL(address, "https://here.invalid");
  const { pathname } = url;
  const stop = (name = "") => {
    if (!quiet.test(name)) {
      stops += 1;
      tell();
    }
    return json({ code: "P0001", message: VIEW_ONLY, details: null, hint: null }, 400);
  };
  const [, rest] = pathname.split("/rest/v1/");
  if (rest !== undefined) {
    if (rest.startsWith("rpc/")) {
      const name = rest.slice(4);
      const answer = Object.hasOwn(answers, name) ? answers[name] : undefined;
      return answer ? json(answer(view)) : stop(name);
    }
    if (method === "HEAD") return new Response(null, { headers: { "Content-Range": "*/0" } });
    if (method !== "GET") return stop();
    return json(rest === "user_roles" ? [{ role: roleIn[view] }] : []);
  }
  if (pathname.includes("/_serverFn/")) return stop();
  if (pathname.includes("/storage/v1/") || pathname.includes("/functions/v1/")) return stop();
  if (pathname.includes("/auth/v1/")) {
    // Staying logged in, and logging out, still work. Changing the password or two-factor does not.
    const login = /\/auth\/v1\/(token|logout|\.well-known\/.*)$/.test(pathname);
    return login || (method === "GET" && pathname.endsWith("/user")) ? null : stop();
  }
  return null;
}

if (typeof window !== "undefined") {
  const real = window.fetch.bind(window);
  window.fetch = (input, init) => {
    if (!now) return real(input, init);
    const request = typeof input === "object" && "url" in input ? input : null;
    const address = request?.url ?? String(input);
    const method = (init?.method ?? request?.method ?? "GET").toUpperCase();
    const answer = answerFor(now.as, address, method);
    return answer ? Promise.resolve(answer) : real(input, init);
  };
}

const watchers = new Set<() => void>();
const tell = () => watchers.forEach((watcher) => watcher());
const watch = (watcher: () => void) => {
  watchers.add(watcher);
  return () => watchers.delete(watcher);
};
/** Null on the server and in an ordinary visit. */
export const useViewing = () =>
  useSyncExternalStore(
    watch,
    () => now,
    () => null,
  );
/** Goes up each time something was stopped, so that the bar can say so. */
export const useStops = () =>
  useSyncExternalStore(
    watch,
    () => stops,
    () => 0,
  );

/** Anything tried out as a student stays on this device only until the view is changed or closed. */
function forget() {
  try {
    for (const name of Object.keys(window.localStorage))
      if (name.includes("00000000-0000-4000-8000-")) window.localStorage.removeItem(name);
  } catch {
    // Nothing was kept.
  }
}

/** Loads the page again both ways, so that nothing read as one account is ever shown as another. */
export function viewAs(as: View, by: string) {
  forget();
  window.sessionStorage.setItem(KEY, JSON.stringify({ as, by } satisfies Viewing));
  window.location.assign(as === "admin" ? "/admin" : "/dashboard");
}
export function stopViewing() {
  forget();
  window.sessionStorage.removeItem(KEY);
  window.location.assign("/admin?section=view");
}
/** After logging out, or when someone else logs in. */
export function dropView(user: string | null) {
  if (!now || now.by === user) return;
  forget();
  window.sessionStorage.removeItem(KEY);
  now = null;
  account = null;
  tell();
}
