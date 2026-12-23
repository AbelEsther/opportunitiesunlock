# Accounts and first-admin setup

## Make your own account the first admin
1. On the website, choose Join free, use your own email and a unique password, and open the confirmation link in your email.
2. In Lovable, open More → Users. Find your email and confirm that it is verified. Copy its user ID, not an email or password.
3. Open More → Database, select the user_roles table, and add a row with that user ID and role admin. Leave the generated ID and date at their defaults. Never give an unverified or unfamiliar account this role.
4. Log out and back in. Open My dashboard, then Open the admin pages.

Alternatively, after you have signed up and verified your email, ask here to make your verified account the first admin. We must verify the account before assigning the role. Do not paste a password into chat.

## What is included
Email/password accounts with verification; login and logout; password reset page; managed Google sign-in; student details and consent pending for under-18s; pending mentor applications; approved mentors see only eligible linked students; admin reviews, consent records, linking and suspension. Parent contact details are stored separately and never readable by mentors.

Consent is recorded by an admin after they receive the guardian's reply. The site does not itself obtain or send parental consent automatically. Messages and account progress syncing are labelled coming soon. Existing practice pages are not changed.

## Verification status
Email verification remains on at the owner's request. No real test accounts were created. Public pages, signed-out route protection, all 81 project tests and real anonymous database access denials passed. All five account views were checked in the browser using mocked replies only; these are not proof of signed-in database access. Full signed-in checks for an adult student, under-18 student, pending mentor, approved mentor and admin remain to be done with authorised accounts. Google completion and the delivery/opening of verification and recovery emails need a real email/Google account and were not exercised end-to-end.

## Practice results
The `study_results` table keeps each student's practice results. The result's ID is made on the student's device, so the same result is never saved twice. Students can add and read only their own; an approved mentor can read only the results of students an admin linked to them, and not while consent is pending; admins can read all. Results cannot be edited or deleted by anyone signed in. The practice pages do not save into this table yet.
