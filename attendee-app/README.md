# Eventify — Attendee App

React 19 + Vite + Tailwind CSS 4 (JavaScript). Independent from the organizer app; both use the same Express backend.

## Setup
```bash
cp .env.example .env
npm install
npm run dev            # http://localhost:5174 (strict port)
```
Backend must run on `http://localhost:5000` (`cd ../backend && npm run dev`).

## Environment
| Variable | Default |
|---|---|
| `VITE_API_BASE_URL` | `http://localhost:5000/api` |
| `VITE_APP_NAME` | `Eventify` |
| `VITE_CURRENCY` | `EGP` |

## Scripts
`npm run dev` · `npm run build` · `npm run lint` · `npm run preview`

## Notes
- Register always creates an **attendee** account; organizer accounts are refused here.
- Checkout is **simulated** — no real payment.
- Only published, upcoming events are listed. Events are published by editing `status` in the database.
- Reviews and comments require a checked-in (used) ticket.
- Cancelling a booking is allowed until 24 hours before the event, and only if no ticket was checked in.
