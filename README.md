# Opportunities Unlock JAMB Mentorship

A website that helps students in Nigeria prepare for JAMB with a readiness test, a weekly study
plan, timed practice and a mentor.

- **Questions** are in `src/lib/study/bank/`, one file per subject. The first option is always the
  correct one; tests shuffle the order before showing it.
- **Scoring, study plans and saving** are in `src/lib/study/`. Students' work is kept in their own
  browser for now, through `store.ts`.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://opportunitiesunlock.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/d5cd6220-18dc-4279-8860-fc54c18ddd6d).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
- **The Study Tutor** is in `src/lib/tutor/`. It needs a student login and Lovable's AI gateway. The
  model, the daily limit and the safety rules are in `tutor.server.ts`, `schema.ts` and `prompts.ts`.
- **Offline use** comes from `public/sw.js` and `src/lib/app/`.
