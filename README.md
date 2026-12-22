# WASSCE Question Bank

WASSCE-style Additional Mathematics and Mathematics practice for Ghana SHS students (new NaCCA curriculum), marked step by step the way WAEC examiners mark (M, A and B marks, follow-through).

## What works now

- Practice by chapter and skill, with three ways to answer: objective (Paper 1), step-by-step checkpoints marked on the device, and "mark it myself" against the scheme.
- Hints, "Explain this" links into the online textbook, and worked solutions.
- Timed mock papers: Paper 1 (40 objective questions, 90 minutes, marked automatically, with DoK and topic breakdown) and Paper 2 (8 Section A + 7 Section B, answer any 4, 150 minutes, self-marked with the scheme). Papers are drawn from the bank, so each one is new.
- Study tools (`/study`): weak-topic check, week-by-week study plan, daily ten (missed questions return after 1, 3, 7 and 21 days) and practice sets. The logic is in `lib/study.ts`; topic areas are in `lib/areas.ts`. No account or AI needed. A new fixed mock paper needs its questions listed in `FIXED_PAPER_SKILLS` so that it counts towards progress.
- Progress: weekly score, weakness map by skill, list of marks lost, with mock papers included. Stored on the device for now.
- Installable (PWA) and works offline: the service worker caches every page on install.
- Links from the textbook: `/#q-<question id>` and `/#am-y1-c05` redirect to the question or chapter.

## Run it

```
npm install
npm run dev        # http://localhost:3000
npm test           # content, marking engine and mock paper tests
npm run build && npm start
```

## Content

`content/<subject>-y<year>-c<chapter>.json`, one file per chapter (see `lib/types.ts`). The tests check that every question is well formed and that the correct answers earn full marks.

## Accounts

Students sign in with Google (Supabase Auth). The device keeps its own copy of all progress and `lib/account.ts` syncs it, so everything works offline and without an account. Parents get a private link (`/parent#<code>`) and no login. Admins use `/admin`.

- Database: `supabase/migrations`. Tables are closed; the browser can only call the functions listed at the end of the file, and each one checks who is asking. `tests/accounts-db.test.ts` runs the real migration in an in-memory Postgres.
- Sign-in stays hidden until the project's URL and publishable key are set in `lib/account-config.ts` or as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_KEY`.
- In Supabase: turn on the Google provider, turn off email sign-ups, and set the Site URL and the allowed redirect URL `<site>/account`.
- First admin: sign in once, then run `insert into public.admins select id from auth.users where email = '<their email>';`. They can add other admins on `/admin`.

## Still to build

1. Payments (Paystack, mobile money) and plan limits.
2. Phone-number sign-in, for students without a Google account.
3. Photo checking of handwritten working (Mathpix OCR, then matching against the scheme; AI only as fallback).
4. Teacher dashboard and Play Store package (Trusted Web Activity).
