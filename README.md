# StayFlow

Minimal AI hotel front desk backend — a hackathon MVP built on Next.js (App Router) and Supabase.

## Stack

- Next.js 15 (App Router, TypeScript)
- Supabase (`@supabase/supabase-js`, server-side only)
- No auth, no ORM, no extra abstractions — just route handlers talking directly to Supabase.

## Project structure

```
app/
  page.tsx                    Operations Dashboard (Kitchen / Spa cards, live-polling)
  api/
    booking/route.ts          GET  /api/booking
    tasks/route.ts            GET  /api/tasks, POST /api/tasks
    availability/route.ts     GET  /api/availability
    reservations/route.ts     GET  /api/reservations, POST /api/reservations
lib/
  supabase/server.ts          Server-side Supabase client
  departments.ts              Kitchen/Spa keyword classification + shared types
```

## Running locally

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the example env file and fill in your Supabase credentials:

   ```bash
   cp .env.local.example .env.local
   ```

3. Start the dev server:

   ```bash
   npm run dev
   ```

4. The API is available at `http://localhost:3000/api/...`.

## Required environment variables

Set these in `.env.local` (never committed — see `.gitignore`):

| Variable | Description |
| --- | --- |
| `SUPABASE_URL` | Your Supabase project URL (Project Settings → API). |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase **service role** key (Project Settings → API). Server-side only — never expose this to the browser. |

These are read server-side in [lib/supabase/server.ts](lib/supabase/server.ts), so they are intentionally **not** prefixed with `NEXT_PUBLIC_`.

## API reference

### `GET /api/booking`

Look up a booking by `booking_number`.

**Request**

```
GET /api/booking?booking_number=38291
```

**Response — 200 OK**

```json
{
  "booking": {
    "id": "b1e2c3d4-...",
    "booking_number": "38291",
    "guest_name": "Jane Doe",
    "room_number": "204",
    "check_in": "2026-08-28",
    "check_out": "2026-08-30",
    "nights": 2,
    "status": "confirmed"
  }
}
```

**Response — 400 Bad Request** (missing `booking_number`)

```json
{ "error": "Missing required query parameter: booking_number" }
```

**Response — 404 Not Found**

```json
{ "error": "No booking found for booking_number: 38291" }
```

---

### `GET /api/tasks`

List all tasks, newest first (used by the Operations Dashboard).

**Request**

```
GET /api/tasks
```

**Response — 200 OK**

```json
{ "tasks": [ { "id": "...", "department": "housekeeping", "guest_name": "Jane Doe", "room_number": "204", "type": "extra_towels", "description": "...", "status": "pending", "created_at": "..." } ] }
```

---

### `POST /api/tasks`

Create a new task (e.g. housekeeping, maintenance, room service request).

**Request**

```
POST /api/tasks
Content-Type: application/json

{
  "department": "housekeeping",
  "guest_name": "Jane Doe",
  "room_number": "204",
  "type": "extra_towels",
  "description": "Guest requested 2 extra towels",
  "status": "pending"
}
```

`status` is optional and defaults to `"pending"` if omitted. All other fields are required non-empty strings.

**Response — 201 Created**

```json
{
  "task": {
    "id": "t9f8e7d6-...",
    "department": "housekeeping",
    "guest_name": "Jane Doe",
    "room_number": "204",
    "type": "extra_towels",
    "description": "Guest requested 2 extra towels",
    "status": "pending",
    "created_at": "2026-08-27T15:04:00.000Z"
  }
}
```

**Response — 400 Bad Request** (missing/invalid fields)

```json
{ "error": "Missing or invalid required fields: department, guest_name" }
```

---

### `GET /api/availability`

Check facility availability for a given date.

**Request**

```
GET /api/availability?facility=private_bath_01&date=2026-08-29
```

`date` must be in `YYYY-MM-DD` format.

**Response — 200 OK**

```json
{
  "availability": [
    { "id": 1, "facility": "private_bath_01", "date": "2026-08-29", "time": "10:00", "available": true },
    { "id": 2, "facility": "private_bath_01", "date": "2026-08-29", "time": "11:00", "available": false }
  ]
}
```

**Response — 400 Bad Request** (missing/invalid `facility` or `date`)

```json
{ "error": "Missing or invalid required query parameter: date (expected format YYYY-MM-DD)" }
```

---

### `GET /api/reservations`

List all reservations, soonest first (used by the Operations Dashboard).

**Request**

```
GET /api/reservations
```

**Response — 200 OK**

```json
{ "reservations": [ { "id": "...", "guest_name": "Jane Doe", "room_number": "204", "facility": "private_bath", "date": "2026-08-29", "time": "18:00:00", "status": "confirmed", "created_at": "..." } ] }
```

---

### `POST /api/reservations`

Reserve an availability slot. Verifies the slot is still available, inserts a row into `reservations`, and marks the matching `availability` row as `available: false`. Not concurrency-safe under simultaneous requests for the same slot — acceptable for an MVP, but note it if extending this later.

**Request**

```
POST /api/reservations
Content-Type: application/json

{
  "guest_name": "Jane Doe",
  "room_number": "204",
  "facility": "private_bath",
  "date": "2026-08-29",
  "time": "18:00:00"
}
```

All fields are required non-empty strings. `date` must be `YYYY-MM-DD`, `time` must be `HH:MM` or `HH:MM:SS`.

**Response — 201 Created**

```json
{
  "reservation": {
    "id": "50711d19-...",
    "guest_name": "Jane Doe",
    "room_number": "204",
    "facility": "private_bath",
    "date": "2026-08-29",
    "time": "18:00:00",
    "status": "confirmed",
    "created_at": "2026-08-28T12:50:43.393394+00:00"
  }
}
```

**Response — 400 Bad Request** (missing/invalid fields)

```json
{ "error": "Missing or invalid required fields: guest_name, room_number" }
```

**Response — 409 Conflict** (slot already booked or doesn't exist)

```json
{ "error": "Slot not available: private_bath on 2026-08-29 at 18:00:00" }
```

## Operations Dashboard

`/` renders a single-page dashboard with two department cards, **Kitchen** and **Spa**, each showing that department's active tasks and reservations.

- Data comes from `GET /api/tasks` and `GET /api/reservations`, polled every 5 seconds client-side.
- Tasks/reservations are assigned to a card by keyword-matching the `department` (tasks) or `facility` (reservations) field — see [lib/departments.ts](lib/departments.ts) for the keyword lists (covers common English and Chinese terms, e.g. `kitchen`/`餐廳` and `spa`/`水療`/`bath`). Add keywords there if your data uses different wording.
- Tasks not matching Kitchen or Spa are omitted from the cards; a footer note reports how many were hidden.
- Any task created within the last 5 minutes is highlighted with a pulsing **NEW** badge — reload or leave the tab open while creating a task via `POST /api/tasks` to see it appear live.

## Error handling

All endpoints validate their inputs and return `{ "error": "..." }` with an appropriate HTTP status:

- `400` — missing or invalid request parameters
- `404` — resource not found (booking lookup only)
- `409` — requested availability slot is already taken (reservations only)
- `500` — Supabase/database error, with the underlying message
