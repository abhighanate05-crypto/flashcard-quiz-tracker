# RecallDeck — Flashcard Quiz & Study Tracker

A responsive, installable Progressive Web App (PWA) for active-recall flashcard studying, spaced-repetition revision, and real-time study progress analytics backed by Supabase Postgres.

## Features

- **Dashboard**: Live totals (total, studied, mastered, pending), daily goal progress bar, current/longest study streak, overall mastery percentage, weak topics, and Due for Revision queue.
- **Flashcard Study Mode**: One-question-per-card active recall with Show Answer, Previous/Next, Shuffle, Subject/Category filters, review counts, and `Again` / `Hard` / `Good` / `Easy` ratings.
- **Manage Flashcards**: Add, edit, delete (with confirmation), search, filter by subject/category/difficulty/mastery, and bulk import/export (CSV, JSON, TSV).
- **Study Progress & Analytics**: Real metrics computed from saved review logs—total reviews, correct/incorrect counts, accuracy %, study time, streaks, daily (14-day) & weekly (8-week) charts, rating distribution, and subject breakdown.
- **Review History**: Full timestamped log of every review with date/subject/rating filters, recently reviewed cards, and frequently missed/hard questions.
- **Revision System**: SM-2 spaced repetition prioritizing difficult and incorrect cards, plus one-click Revision Restart (without losing historical review logs).
- **Installable PWA**: Works offline and installs on Android, iPhone/iPad, and desktop.

## Local Development

```bash
npm install
cp .env.example .env
# Fill in VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY
npm run dev
```

## Tests & Build

```bash
npm test
npm run build
```
