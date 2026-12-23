# Accounts and first-admin setup

## Make your own account the first admin
1. On the website, choose Join, use your own email and a unique password, and open the confirmation link in your email.
2. In Lovable, open More → Users. Find your email and confirm that it is verified. Copy its user ID, not an email or password.
3. Open More → Database, select the user_roles table, and add a row with that user ID and role admin. Leave the generated ID and date at their defaults. Never give an unverified or unfamiliar account this role. The email must be new: one that already has a student, mentor or school account cannot be an administrator too.
4. Log out, then use Administrator log in at the foot of the log in page. This account cannot log in as a student, mentor or school.

Alternatively, after you have signed up and verified your email, ask here to make your verified account the first admin. We must verify the account before assigning the role. Do not paste a password into chat.

## What is included
Email/password accounts with verification; login and logout; password reset page; managed Google sign-in; student details and consent pending for under-18s; pending mentor applications; approved mentors see only eligible linked students; admin reviews, consent records, linking and suspension. Parent contact details are stored separately and never readable by mentors.

Consent is recorded by an admin after they receive the guardian's reply. The site does not itself obtain or send parental consent automatically. Messages are not connected yet.

## Verification status
Email verification remains on at the owner's request. No real test accounts were created. Public pages, signed-out route protection, all 81 project tests and real anonymous database access denials passed. All five account views were checked in the browser using mocked replies only; these are not proof of signed-in database access. Full signed-in checks for an adult student, under-18 student, pending mentor, approved mentor and admin remain to be done with authorised accounts. Google completion and the delivery/opening of verification and recovery emails need a real email/Google account and were not exercised end-to-end.

## Practice results
The `study_results` table keeps each student's practice results. The result's ID is made on the student's device, so the same result is never saved twice. Students can add and read only their own; an approved mentor can read only the results of students an admin linked to them, and not while consent is pending; admins can read all. Results cannot be edited or deleted by anyone signed in. A student's device adds to this table when they are logged in, and `delete_progress` lets them delete their own work. Their study plan is saved in `study_progress` (`docs/database/study-progress.sql`).

## Other records (database only, no pages yet)
- `reports`: contact messages. Concerns about a person are marked urgent automatically. Only admins read them. The form on the Contact page saves them with `submit_report` (three an hour for each connection or email). They appear in Admin > Contact messages. Nothing sends an email.
- `admin_withdraw_consent`: an admin withdraws recorded parental consent. It keeps the date, unlinks the mentor and returns the student to consent pending, which locks the tutor and mentoring.
- `courses`, `scholarships`, `key_dates`: admins add, edit and approve; each needs a source name, an https source link and the date checked. Visitors see approved items only; scholarships are hidden the day after their deadline (Nigerian time).
- `student_stories` with `student_story_permissions`: a story cannot be approved without the student's permission, and a parent's if under 18. An admin or the student (`withdraw_my_story`) can withdraw it. Visitors never see who the student is.
- `certificates`: issued only by an admin; the code is created automatically. A student reads their own.
- `parent_updates`: the student agrees or stops with `set_my_parent_updates`; an admin records the parent's choice with `admin_set_parent_updates_consent`. Updates count as on only when both have agreed. Nothing sends email.
