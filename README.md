# Hostel 1–6 Mess Manager (PWA)

A Progressive Web App (PWA) for tracking daily hostel mess attendance (hazri), meal units, monthly mess billing, and weekly menu exports with offline-first local caching and MongoDB cloud sync.

## Features

- **Daily Meal & Unit Tracking:** Track Breakfast, Lunch, and Dinner units, variants, extras, daily notes, and 2nd Hazri unit calculations (`(2 × meal units) + 10u`).
- **Offline Queue & Auto-Sync:** Persists logs, month configurations, and profile details in `localStorage` and queues offline updates in `hostel_mess_pending_queue_v1` to sync automatically when connectivity returns.
- **Weekly & Monthly Reports:** View daily, weekly, and monthly unit summaries, configure per-month unit rates and fixed charges, mark bills paid, and import/export data.
- **Single-Page PDF Menu Export:** View the weekly mess menu modal and save a clean single-page A4 PDF schedule.
- **Installable PWA:** Powered by `vite-plugin-pwa` with `192x192` and `512x512` PNG icons and service worker caching.

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS, `vite-plugin-pwa`, `lucide-react`, Axios
- **Backend & Database:** Node.js, Express, MongoDB

## Environment Variables

Create `client/.env` (and configure the same variable in Vercel project settings):

```env
VITE_API_URL=[https://your-backend-api-url.com/api](https://your-backend-api-url.com/api)
