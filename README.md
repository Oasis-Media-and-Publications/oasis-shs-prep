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

## Still to build

1. Accounts and progress sync (Supabase), so progress follows a student across devices.
2. Payments (Paystack, mobile money) and plan limits.
3. Photo checking of handwritten working (Mathpix OCR, then matching against the scheme; AI only as fallback).
4. Teacher dashboard and Play Store package (Trusted Web Activity).
