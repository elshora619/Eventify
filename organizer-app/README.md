# Eventify — Organizer App

React 19 + Vite + Tailwind CSS 4 (JavaScript). Independent from the attendee app; both use the same Express backend.

## Setup
```bash
cp .env.example .env   # then adjust if needed
npm install
npm run dev            # http://localhost:5173 (strict port)
```
Backend must run on `http://localhost:5000` (`cd ../backend && npm run dev`).

## Environment
| Variable | Default |
|---|---|
| `VITE_API_BASE_URL` | `http://localhost:5000/api` |
| `VITE_APP_NAME` | `Eventify Organizer` |
| `VITE_CURRENCY` | `EGP` |

## Scripts
`npm run dev` · `npm run build` · `npm run lint` · `npm run preview`

## Notes
- Register always creates an **organizer** account; attendee accounts are refused here.
- **New events are created as Draft.** There is no publish button: set `status` to `"published"` in the database to make an event visible to attendees.
- Ticket types are create-only (no edit/delete endpoint).
- Event details/edit read the event from `GET /events/my-events` (there is no organizer get-by-id endpoint).
- Dashboard statistics come from `GET /organizer/dashboard`.
- The QR scanner needs HTTPS or `localhost`; a manual token field is always available.
- AI summary calls Gemini through the backend (up to ~30 s) and is kept in memory only.
