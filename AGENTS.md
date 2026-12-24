<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Site conventions

- Wording shared across pages (button labels, site name, syllabus link) lives in `src/lib/site.ts`; never hard-code it in a page. Why: the owner wants labels changeable in one place.
- The platform is called UnlockJAMB. "By Opportunities Unlock" must always show with the name, and nothing may suggest
  it is an official JAMB site. Students are free; schools pay. The owner has not given a school price.
- School accounts exist in the database (`schools`, `school_teachers`, `students.school_id`, reached only through the `school_*`, `join_school_*`, `leave_school`, `register_school` and `admin_set_school` functions), and `/dashboard` is theirs, with a side menu (`schoolGroups` in `use-side-menu.ts`) and one section for each part. Why: a school must only ever get the limited columns those functions return.
- Home-page building blocks live in `src/components/site/`; the arched doorway (`Door`, `ArchFrame`) is the brand motif and is reused rather than redrawn.
- Student practice lives in `src/lib/study/` (questions, marking, plans) and `src/components/study/`. All reading and saving goes through `store.ts`, which keeps a separate copy on the device for each student. `sync.ts` saves a logged-in student's copy to their account (`docs/database/study-progress.sql`) and joins copies with `merge.ts`. Never send `lesson` or `notes`: the privacy page says they stay on the device. In `bank/`, the first option is always the correct one.
- The AI study tutor must stay behind `requireSupabaseAuth`, the consent check and the daily limit: every request spends the owner's credits, and many students are under 18. Do not switch it to a Gemini model, because Google's API terms bar apps likely to be used by under-18s.
- The tutor draws its diagrams as SVG in the same reply, so they cost no extra request (`src/lib/tutor/picture.ts`, `PictureView.tsx`). Show them only inside an `<img>`, after `cleanSvg`: never put the tutor’s SVG or any HTML from it into the page itself.
- `public/sw.js` must never store account pages, database replies or tutor replies.

## Guides, accessibility and admin

- JAMB dates live in `src/lib/jamb/dates.ts` and courses in `src/lib/jamb/courses.ts`. Only add facts
  from JAMB or a university's own website, with the source and the date checked. Never estimate.
- `[TO CONFIRM]` marks a fact the owner still has to supply. Do not fill it in for her.
- Display choices are set as `data-*` on `<html>` by `src/lib/app/display.ts` and styled in
  `src/styles.css`. Check new pages at 360px wide with extra large text, "Easier to read" and Dark.
- `/admin` relies on row level security: hiding the page is not the protection. The impact report must
  never include names or contact details, and must say "Not enough data" rather than show a false 0.

## Past JAMB questions

- `src/lib/study/bank/past/*.json` holds `[question, correct answer, three wrong answers]` by topic.
  About one printed answer in ten was wrong, so never import an answer key without checking it.
- `worked: true` marks papers without an answer key whose answers no teacher has reviewed; results pages then
  say "our answer". The owner confirmed on 22 December 2026 that all 5,127 without a key had been reviewed.
- Put unreviewed answers in `past/worked/<subject>.json` and pass `true` to `past()`.
- Do not add the PDFs themselves, or link to them. Do not claim that JAMB approves this site.

## Live quizzes and live classes

- The database part is `docs/database/live-quizzes-and-classes.sql`. Lovable applies it as a migration; until
  then the pages say "not open yet" (`isMissing` in `src/lib/live/api.ts`). If it changes after that, add a new
  file with only the change.
- The `live_*` tables have no grants or policies on purpose. All access goes through the `live_*` functions, which
  check who is asking. Never return `meeting_url` or correct answers to students from anywhere else.
- Notices and reminders show inside the site only. Never say that an email, text or phone alert was sent.
- Games with others (`src/lib/study/group-games.ts`, `docs/database/games-with-others.sql`) send question IDs from the bank and
  a letters-only name, never words a student typed. Keep it so: many players are under 18.
- As the owner asked, there is no page where students make their own quiz. The Game room (`src/lib/study/games.ts`) has
  three set games and sits under Study plan in the menus. The end-of-week quiz is reached only from the study plan. Live classes and Live quizzes each have their own
  place, and Resources and Contact are in the menu on every page. Live quizzes need a login.
- Sessions left unfinished move into the next week (`rollOver`), which also adds them to that week's quiz. Reminders in the
  last three days of a week show inside the site to the student and their mentor. They are not sent anywhere.
- The end-of-week quiz stays locked until every session of that week is ticked (`sessionsLeft`), as the owner asked.
- Practice, with its mock exam, is the only studying open to visitors, and must stay in the menu for them. The pages in
  `isStudentPage` (`src/lib/account/staff.ts`) ask a visitor to join first. They must still work offline for someone logged in.

- Students see their live quiz score, place, average and highest score as soon as they finish (`docs/database/quiz-standing.sql`,
  `QuizStanding.tsx`), as the owner asked. Never name other students there, and keep the answers hidden until the quiz closes.
- `docs/database/class-tracking.sql` keeps each class's history in `class_events` (a trigger writes it) and who asked for a class.
  `ClassDesk.tsx` shows both under Admin > Schedule a class, and `Finished.tsx` shows quizzes and classes that are over. Classes are
  cancelled, never deleted. Mentors and schools ask with `request_class_for_group`, students with `live_request_class`.

## Account architecture

- Administrators approve or reject every new student, mentor and school in one place: Admin > Applications
  (`Applications.tsx`, `src/lib/account/sign-ups.ts`, `docs/database/review-sign-ups.sql`). A student who is waiting or rejected can
  practise and plan, but has no tutor, live classes, live quizzes, games with others, mentor or school. This is separate from
  parental consent: an under-18 needs both.
- The mentor application is `MentorApplication.tsx`, with its limits in `mentor-application.ts` and
  `docs/database/mentor-applications.sql`. Students may see only an approved mentor's name, photo, subjects and bio (`mentor_cards`);
  everything else is for administrators. Adults can apply with a student account, which becomes a mentor account when approved.
  If the rules on `/mentor-code` change, change `CODE_VERSION` too.
- Only people who run a school may register one (`schoolRoles` in `school.ts`, `docs/database/school-checks.sql`). A new school
  cannot be switched on until an administrator records that they called it (`school_checks`).
- Every student and approved mentor has a permanent number, shown as 001 (`number.ts`, `docs/database/member-numbers.sql`).
  Never use it to log in, link accounts or prove who someone is, because anyone can guess it.
- New passwords follow `src/lib/account/password.ts` and are typed twice (`NewPassword.tsx`), on `/join` and `/reset-password`.
  Never check them at login: older accounts may have shorter ones.
- The side bar comes from `src/components/account/use-side-menu.ts`, and `StudyPage` shows it on the dashboards and on every
  page it opens. Mentors, schools and administrators keep it on every page of the top menu that a student does (`keepsMenu`), with the matching button marked (`staffPart`). The picture and name at the top stay in place, and only the list (`.side-list`) scrolls. Everyone’s side bar ends with one Resources button that opens and closes its four pages (`folds`), and it stays on those pages and on Contact: `TextPage` and `StudyPage` share `PageHeader` and `PageFrame`, so the page keeps its place (and anything typed) when the menu appears. Contact in the menus opens Messages for people who are logged in (`ContactLink`). It never shows while a student is taking a test. The two headers use the same menu text size.

- As the owner asked, visitors see one Join button in the menu, which leads to both joining and logging in. The Account
  menu shows only to people who are logged in.

- A school's teacher list is `docs/database/school-teacher-list.sql`; until Lovable applies it, the upload is hidden on
  the school dashboard. Spreadsheets are read in the browser (`src/lib/account/spreadsheet.ts`) and never uploaded. The
  templates are `public/*-template.xlsx`: keep their headings in step with `headings` there.
- One email has one type of account (student, mentor, school or admin), as the owner asked. The database rule is
  `docs/database/one-account-type-per-email.sql`. Every login goes through `enterAs` in `src/lib/account/kind.ts`,
  which logs people out if they chose the wrong type. That is guidance only: access always follows the database role.
- App sessions are owned by `src/lib/account/session.tsx`; it owns account lifecycle changes and clears private queries on sign-out. Why: session and cache state must agree across pages.
- Private dashboards and admin routes live under `_authenticated`; Cloud RLS and checked database functions enforce permissions independently. Why: URL guards alone cannot protect private records.
- Contact messages and class or quiz reports are never removed when resolved. Database triggers write every change to
  `case_events` (`docs/database/report-tracking.sql`), and `src/components/admin/Cases.tsx` shows both in one list, Message report.
- Everyone is in one group: a school, an organisation (`schools.kind`) or Opportunities Unlock. Names never cross groups. Chats, groups and
  the second school admin are in `docs/database/groups-and-chats.sql`; `chat_people` and `may_chat` decide everything. Use
  `my_school_owner()`, never `owner_id = auth.uid()`, for what either admin of a school may do. At most two admins each, by design.
- A school’s admins read only their own group’s chats (`docs/database/school-chats.sql`). Each message is stamped with the writer’s group
  when it is sent, so a school never sees words from before someone joined or after they left. Reports still go only to our administrators.
- All message pages use `src/components/site/Mailbox.tsx`: a short list on the left, what is open beside it, one at a time on phones. What is
  open is in the address (`?open=`), so the back button works. Countries and states are chosen from `src/lib/account/places.ts`.
- A student’s request for a mentor goes to an administrator of their group, then to the mentor (`docs/database/mentor-requests.sql`). Nobody
  skips the administrator, not even with a mentor’s code. Direct assignments also wait for mentor acceptance.
- The Game room needs a login (`NeedsLogin`). Practice, the mock and the tests do not. Mentors have no Settings: it is all in My details.
- Ranked games: `docs/database/game-room.sql`, `src/lib/games` and `src/components/games/play`. Questions are picked and marked in
  `play.server.ts` with the service key. The `play_start_*` and `play_finish` functions are for the server only: never grant them to
  `authenticated`, and never take a score from a browser. Nicknames come only from `words.json`, which must match the SQL. Leaderboards
  show real activity only, and never a real name to a student. Game XP never touches readiness, weekly quizzes or the study plan.
- Extra time (`docs/database/extra-time.sql`) is added by whoever runs a class, live quiz or game, and always for everyone. There is no
  personal extra-time setting, by the owner’s choice. Practice and solo games offer it before they start; the mock and tests do not.
- Every chat can be read by administrators, the page must always say so, and `admin_read_chat` records it. Keep the block on phone
  numbers, emails and links for students and mentors.
- There is one Super Admin (`platform_owner`, tied to the account's ID) and any number of administrators. Everything is enforced in
  `docs/database/super-admin.sql`: once the Super Admin is set, `has_role(…, 'admin')` is false for a login without two-factor. New
  administrators are invited by one administrator and approved by the Super Admin. Never add another way to give the role.
- `admin_log` cannot be edited. It names students and mentors by number only. Add a trigger or `write_log` for any new thing
  administrators can change. The words of a concern leave the database only through `admin_open_case`, which records it.
- People with an account are answered inside the site: Message report for administrators, Messages on the dashboard for everyone else
  (`Conversation.tsx`, `src/lib/account/messages.ts`, `docs/database/message-replies.sql`). Visitors must give an email address and
  are answered from the owner's own email. The site sends no email. Never show people which administrator answered.
- Contact pictures are in `report_pictures` (`docs/database/report-pictures.sql`), made small in the browser by
  `src/lib/pictures.ts`. Only administrators can read them. Never make them public.
- A mentor can give one subject outside the JAMB list, saved as `Other: …` (`src/lib/account/other-subject.ts` and
  `docs/database/mentor-other-subject.sql`). Students cannot.
- Students find a school or mentor with `src/lib/account/links.ts` (`docs/database/find-school-and-mentor.sql`). The school or
  mentor must accept, except with a school's own student code. Searches never return an email or phone number.
- Administrators delete accounts with `deleteAccount` in `src/lib/account/admin.functions.ts`, which checks the role on the
  server and never deletes an administrator. New tables that hold a person's data must cascade from their account.
- Tutor counts are in each account's `app_metadata.tutor` (`src/lib/tutor/use.ts`). Administrators see counts only: tutor
  conversations are never stored.

## Groups and the activity log

`docs/database/assign-and-logs.sql`. A group is a row in `schools`, or null for Opportunities Unlock. `schools.owner_id` is
null until the first admin accepts, so use `school_is_open(owner_id)`, never `account_is_active(owner_id)`. A mentor and their
students are always in the same group. `admin_log` cannot be changed or deleted by anyone; write to it with `write_log`, by
number and never by a student's name. Scores cannot be changed or deleted by students.

## Game questions, live duels and mentors asking for students

- `docs/database/question-checks.sql`: `play_items` holds the Daily Brain Teaser and Spot the Mistake. Only the Super Admin approves a
  question, and nothing unapproved may reach a student. Answers stay in the database until a student has answered: never put these
  questions in the bank or in the browser. Practising one stops it giving XP for 14 days.
- `docs/database/live-duels.sql`: a duel with a friend is live, with a code. The student who set it up starts, pauses, continues and
  ends it. Questions are hidden while it is paused. A duel against any student is still played by each in their own time.
  It also has the three kinds of mentor competition (`style`: quiz, best, mistake).
- `docs/database/mentor-asks.sql`: mentors ask for one student or offer places; an administrator of their group decides.
- A new game needs a card in three places: `Games` and `Visitor` in `game-room.index.tsx`, and `kinds` or `own` in `SetUpGame.tsx`.
- Mentors and administrators see `SetUpGame.tsx` as their Game room, where Play is replaced by Set up a competition.
- `BackArrow` is at the top of every `StudyPage` and `TextPage`.
- A message sent without logging in moves into the account with the same verified email (`docs/database/link-messages.sql`), except a
  concern about a person, which stays with email replies for safety.
- Mentors, schools and administrators have no Practice or AI study tutor in the menus (they get AI tutor use instead), and no study plan, progress page or readiness test (`src/lib/account/staff.ts` lists those pages, and
  `StudyPage` swaps them for a note). A mentor sees each linked student's plan and calendar under Students’ plans, through
  `mentor_student_plan()` (`docs/database/mentor-sees-plan.sql`). It is for looking only: `PlanView` without `study` changes nothing.
- The admin side menu is `src/lib/account/admin-pages.ts`: one button for each page, with its parts as tabs. Every part keeps its own
  `?section=` address, because notifications link to it. Add a new part to a page that fits before adding a button.
- Invitations to administrators are emailed by the login service (`src/lib/account/invite.server.ts`), only to an address that is in an
  open invitation the asker may manage. The link opens `/welcome`. Say an email was sent only when that call says so.
- An administrator, ours or a school's, can be a mentor too with the same email (`docs/database/admin-mentors.sql`). `user_roles` still
  holds one role, admin or school; mentoring is an approved row in `mentors` beside it, so ask `is_active_mentor()`, never the role.
  Students can never be anything else. Their chats with their own students are personal ones that other administrators can read.
- A group's main admin can pause and remove its mentors and students (`docs/database/group-pauses.sql`); the second admin cannot. A row
  in `group_pauses` means the group paused them, and deleting it restores them. A pause without a row is ours, and a group cannot end it.
- The Game room has two faces. Students play. Mentors, administrators and a school's admins set up competitions (`SetUpGame.tsx`), and
  never see Play. A group's competition has `play_competitions.school_id` (`docs/database/group-competitions.sql`), so always ask
  `play_invited()` who it is for, not `live_invited()`.
- A school's admins schedule classes and create live quizzes for their own students (`docs/database/group-classes.sql`), on one page
  laid out like the administrators' (`teachingParts`, `ClassDesk`, `Finished` with `group`). `school_id` on the class or quiz says whose it
  is, and `live_invited()` keeps it inside the group. Their lists never hold emails. A request is answered for one group at a time.
- A check such as `live_can_run_class()` must always give yes or no. `if not <unknown>` lets people through, so wrap it in `coalesce(…, false)`.

**Pictures and logos** (`docs/database/profile-pictures.sql`, `src/lib/account/picture.ts`): `my_picture()` and `set_my_picture()` only ever touch the caller’s own picture, or the logo of the school they are an admin of. Never send a student’s picture to anyone else: many are under 18. A mentor’s is on `mentor_cards()`. An administrator’s name is in `docs/database/admin-names.sql`; never show an email under a picture.

**View as** (`src/lib/account/view-as.ts`): the Super Admin can look at the site as each type of account. It is a made-up new account. `window.fetch` answers or stops every request to the database, login service and server functions, so nothing is read or saved. When you add a database function that a page reads on opening, add what it says to a new account to `answers`; anything not listed counts as a change and is stopped.

**Registration details** (`docs/database/person-details.sql`, `src/lib/account/person.ts`): every registration form shows `PersonFields` (age, gender, WhatsApp, social media) and saves it before the account is made. Only the person and our administrators read it. A student’s `is_adult` comes from the age.

**One mentor** (`docs/database/one-mentor.sql`): a student has one mentor, and one unanswered offer at a time.

**Notifications** (`src/components/site/Notifications.tsx`): news, reminders and study-week notes are in the bell in both headers, never in a box on a page. Opening one clears it (`docs/database/read-one-notification.sql`).

**A class without a link** (`docs/database/class-link-and-quiz.sql`): `meeting_url` may be empty. `live_list_classes` only says `has_link`; it never sends the link. `/live-quizzes/host?for=<class>` makes a quiz for a class.

**Support and reports** (`docs/database/support-and-reports.sql`, `src/lib/account/support.ts`): `student_activity()` is the one place that works out activity, attendance, quizzes and scores. Attendance nobody marked is “Not marked”, never absent or zero. Contact columns, like the full export, are for the Super Admin only. Every download goes through `admin_report` or `programme_results`, which write `report_downloads`. The partner report hides numbers from 1 to 4.

**A mentor who is an admin too** (`src/components/admin/MakeAdmin.tsx`): the button on a mentor’s page uses the same invitations as the Administrators page (`invite_admin`) and the school’s page (`admin_invite_school_admin`). The mentor always accepts it themselves.

**Material for the tutor** (`src/lib/tutor/files.ts`): files are read in the browser, up to 50 MB. A PDF whose pages are pictures throws `ScannedPdf`; the student picks up to 5 pages, and each goes through `readPhoto` as one request. `public/pdf/` holds the picture decoders from `pdfjs-dist/wasm`: copy them again when that package is updated.

**Contacting us**: use `<MessageUs>` (`src/components/account/MessageUs.tsx`), never an email link. It opens a new message in Messages for people with a dashboard, and the Contact page for anyone else. Only the contact form shows an email link, and only when a message could not be sent.

**Editing profiles** (`docs/database/edit-profiles.sql`, `src/components/account/EditProfile.tsx`): `profile_editor()` is the one place that says who may change whom. Students change their own; administrators change students and mentors; a school’s admins change those in their school; only the Super Admin changes administrators and schools. Numbers, emails, account types, consent and approval are never in the form. The log names the fields, never the answers.

**Page layout** (`PageFrame.tsx`): the side menu starts at the top, beside the title, and the title and the page share one left edge. On wide screens the bars, header and side menu stay still while the page scrolls: `SidePanel` measures them and `styles.css` places them. The blue behind the title and the footer both start to the right of the menu, so they never push it or show behind it.

**Exam-day guide** (`src/routes/exam-day.tsx`, `src/components/exam/Scenes.tsx`): the drawings are our own. Never draw a real JAMB slip or logo.

**Reading text** (`src/lib/jamb/reading-text.ts`, `src/lib/study/bank/reading-text.ts`, `/practice/wounds-to-wings`): 100 questions in our own words, as the Use of English topic `READING_TOPIC`, so practice, mocks, games, competitions and new study plans use them. The readiness test leaves them out. The tutor gets our own notes (`src/lib/tutor/book-notes.ts`) only when a lesson is about the book. JAMB owns the book with all rights reserved: never add a copy, a download or passages without its written permission.

## Guide pages with drawings

- `/key-dates` holds the dates (`KeyDates.tsx`) and the course checker (`CourseChecker.tsx`), as the owner asked. `/course-checker` only redirects to `/key-dates#checker`.
- `/exam-day`, `/after-jamb` and `/key-dates` use `<TextPage wide>`. Shared pieces (`Part`, `Badge`, `Todo`, `JumpTo`, `linkClass`) are in `src/components/exam/parts.tsx`, and our own drawings are in `src/components/exam/Scenes.tsx`. Never draw a real university, JAMB or network logo.
- The facts on `/after-jamb` were checked on 22 December 2026, using the 2026 steps. JAMB may change them for 2027, so check again then. The date is not shown on the page, at the owner’s request.
- "Built by Esther Abel" at the foot of every page comes from `site.builder` in `src/lib/site.ts`.
- The course checker reads `src/lib/jamb/course-list.ts`, copied from JAMB's online brochure (IBASS). Add an entry only after reading it there. If the brochure is unclear, put the subject in `unsure` or leave the course out: never guess. Check every entry again when JAMB updates its brochure.

**Unlock the Campus and Team Quest** (`docs/database/campus-and-teams.sql`, `src/lib/games/campus.ts`, `CampusMap.tsx`, `Campus.tsx`, `Quest.tsx`, `StaffTeams.tsx`): the places and pass marks are in the SQL and in `campus.ts`, and a test compares them. Only ranked rounds open a place, and `play_finish` decides it. A team has up to 5 students from any school, under nicknames, with no chat and a name from `words.json`. A member plays 3 quest rounds a week, not a day. Points stay with the team they were won for (`play_rounds.team_id`). Staff see real names only through `play_real()`. The map is our own drawing: never use a real university.

**Earlier study plans** (`src/lib/study/archive.ts`, `PastPlans.tsx`): a plan is never overwritten. `saveSetup`, a new readiness test and `mergeWork` put the old plan and its weekly quizzes in `study.past`, so `results` holds only the current plan's quizzes. Anything that looks at all of a student's work (scores, badges, streaks, weak topics, sending to the account) must use `allResults(study)`. Plans are told apart by `madeAt`. A plan replaced on the day it was made, with no work done, is not kept.

**Correcting a past question** (`src/lib/study/bank/past/*.json`): change the words in its row and add its old id as a sixth item, without the `xxx-past-` part. The id is made from the words, so without this, saved tests, duels and scores would lose the question. On 24 December 2026 every Commerce, Christian Religious Studies, Principles of Accounts and Literature question was read and corrected.
Reasons for past answers are in `past/why/*.json`, by the last part of the id. Accounts, Commerce, Christian Religious Studies, Literature, Mathematics, Physics, Chemistry, Biology and Economics have one for every past question: add one with any new question there.

**Who a mentor works with** (`WithSchool.tsx`, `docs/database/independent-mentors.sql`): with us (`us`), with a school (`school`) or Other (`none`), for someone linked to no school or organisation. Other uses the same application and the same review by an administrator; the application is marked `independent`.

**Account needed**: the mock exam needs a login, like the study plan (`isStudentPage`). Practice by subject and Wounds to Wings do not. The Install bar at the top was removed at the owner’s request; `/install` is still linked in the footer.

**How many questions we have** (`src/lib/study/bank-sizes.ts`): only our administrators see the total for each subject, on the admin Overview. Never import that file, or write a subject's total, on any page that students, mentors or schools can open.

**How long a mentor would like to mentor** (`docs/database/mentoring-time.sql`, `mentor-time.ts`, `MentorTimeField.tsx`): asked on `/join?as=mentor`, carried in the address (`time`), and saved from the form after it, just before the application or joining a school. Administrators see every answer; a school’s admins see those of its own mentors.
