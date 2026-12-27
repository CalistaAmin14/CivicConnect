# CivicConnect — Build Plan

> Smart public issue reporting platform. Citizens photograph a civic problem (pothole, garbage,
> broken streetlight, water leak), the location is captured automatically, AI classifies it,
> it is routed to the responsible department, and everyone can track it to resolution.

Started: 2026-12-19

---

## 1. Users and roles

| Role | Who | Can do |
|---|---|---|
| **Citizen** | Anyone who signs up | Report issues, track their own reports, browse the public map, upvote issues |
| **Officer** | Department staff (created by an admin) | See their department's queue, change status, add notes and a "resolved" photo |
| **Admin** | City / platform admin (created by the seed script) | Dashboard, triage unclassified issues, reassign departments, manage departments and officers |

A new sign-up is **always** a citizen. The role is never taken from the request body.

## 2. The core flow

```
Citizen takes photo ──► location from photo GPS (EXIF) ─► or browser geolocation ─► or drop a pin
        │
        ▼
Gemini looks at the photo ──► suggests { category, severity, title, description, confidence }
        │                    (citizen can correct before submitting)
        ▼
Duplicate check: same category, still open, within ~50 m? ──► "Upvote the existing one instead?"
        │
        ▼
Issue saved ──► category → department lookup ──► status = assigned
        │           (admin triages instead when: category "other", the AI is confident the photo
        │            shows a different category, or the AI says it isn't a street problem)
        ▼
Officer works it:  assigned ──► in_progress ──► resolved   (or ──► rejected with a reason)
        │
        ▼
Every change is appended to statusHistory → citizen sees a timeline
```

## 3. Tech stack and decisions

| Layer | Choice | Why |
|---|---|---|
| Frontend | React + Vite, React Router, TanStack Query, Tailwind CSS | Modern standard; TanStack Query handles caching/loading/error states |
| Maps | **Leaflet + OpenStreetMap** (react-leaflet) | Free, no API key or billing account |
| Reverse geocoding | OpenStreetMap Nominatim | Free; max 1 request/second, so debounce it |
| Backend | Node.js + **Express 5** | Express 5 catches errors from async handlers natively |
| Database | **MongoDB Atlas** (free M0) + Mongoose | `2dsphere` index gives us "issues near this point" queries |
| Validation | Zod | Same style of schema for every request body |
| Auth | JWT in an **httpOnly cookie**, bcrypt hashing, role middleware | Token is not readable by JavaScript, so XSS cannot steal it |
| Photos | **Firebase Storage** behind a storage driver (`local` in dev) | Firebase Storage needs the Blaze plan (card on file, free tier still applies) |
| AI | **Gemini API** (multimodal, structured JSON output) | One call turns a photo into a category + severity + title |
| Charts | Recharts | Admin dashboard |
| Quality | Vitest, Supertest, mongodb-memory-server, ESLint | Tests are a big CV signal |
| Ship | Docker, GitHub Actions, Vercel (client) + Render (API) | Live demo link on the CV |

In development the Vite dev server proxies `/api` to the Express server, so the browser sees one
origin and cookies just work. In production, Vercel rewrites `/api/*` to the Render API for the
same reason.

## 4. Data models

**User**: `name, email (unique), password (hashed, never returned), role, department (officers only), lastLoginAt, deactivatedAt (an admin removed their access), timestamps`

**Department**: `name, code (e.g. ROADS), categories[] (which issue categories it handles), email, isActive`

| Code | Department | Handles |
|---|---|---|
| ROADS | Roads & Infrastructure | pothole |
| SANITATION | Sanitation & Waste Management | garbage |
| ELECTRICAL | Electrical & Street Lighting | streetlight |
| WATER | Water Supply & Drainage | water_leak, drainage |
| *(none)* | Admin review queue | other (always: no department can take it) |

**AiAnalysis**: { user, model, result, createdAt }. A suggestion kept for 1 hour (TTL index) between
"analyze" and "submit", so the issue stores what the AI really said, not what the browser claims.

**Issue** (Phase 2+):
```
title, description
category        pothole | garbage | streetlight | water_leak | drainage | other
severity        low | medium | high
ai              { isCivicIssue, category, severity, title, confidence, model, analyzedAt }   ← what the AI said
triageReason    why it waits for an admin instead of going to a department ('' if it doesn't)
photo           { url, path, thumbUrl, thumbPath, width, height }  ← WebP, metadata stripped
location        GeoJSON Point { type: "Point", coordinates: [lng, lat] }   ← 2dsphere index
address         human-readable, from reverse geocoding
department      → Department
status          submitted | assigned | in_progress | resolved | rejected
statusHistory[] { status, note, by → User, at }
reporter        → User
upvotes[]       → User   (+ upvoteCount for sorting; the list itself is never sent to the browser)
resolution      { note, photo, by → User, at }   ← the officer's note and "after" photo; cleared if reopened
statusHistory[] also has comment: what the officer wrote (note is the event, e.g. "Work started")
timestamps
```

## 5. API

| Method | Endpoint | Who | Phase |
|---|---|---|---|
| GET | `/api/health` | anyone | 1 |
| POST | `/api/auth/register` | anyone | 1 |
| POST | `/api/auth/login` | anyone | 1 |
| POST | `/api/auth/logout` | anyone | 1 |
| GET | `/api/auth/me` | logged in | 1 |
| POST | `/api/issues` | citizen | 2 |
| GET | `/api/issues/mine` | citizen | 2 |
| GET | `/api/issues/:id` | anyone (rejected ones: only their reporter) | 2 |
| GET | `/api/issues?bbox&status&category` (public map) | anyone | 2 |
| GET | `/api/geo/reverse?lat&lng` (address for a point) | logged in | 2 |
| POST | `/api/auth/forgot-password`, `/api/auth/reset-password` | anyone | 4 |
| POST | `/api/issues/analyze` (photo → AI suggestion) | citizen | 3 |
| GET | `/api/issues/nearby?lat&lng&category` (duplicate check) | citizen | 3 |
| POST / DELETE | `/api/issues/:id/upvote` ("affects me too", and taking it back) | citizen | 3 |
| GET | `/api/officer/queue?status&sort&page` | officer | 4 |
| PATCH | `/api/issues/:id/status` (status, comment, optional "after" photo) | officer (own dept), admin | 4 |
| GET | `/api/notifications`; POST `/api/notifications/:id/read`, `/read-all` | logged in | 4 |
| GET | `/api/admin/stats` (totals, by type, by department, 12-week trend: one `$facet` aggregation) | admin | 5 |
| GET | `/api/admin/issues?list=triage\|overdue&page` | admin | 5 |
| GET | `/api/admin/map` (every open report as a light point, for the clustered map) | admin | 5 |
| PATCH | `/api/issues/:id/department` (departmentId, category?, comment?) | admin | 5 |
| GET / POST / PATCH | `/api/departments`, `/api/departments/:id` (switched off, never deleted) | admin | 5 |
| GET / POST | `/api/admin/officers` (adding one emails an invite) | admin | 5 |
| PATCH | `/api/admin/officers/:id` (departmentId, active) | admin | 5 |
| POST | `/api/admin/officers/:id/invite` (a fresh link) | admin | 5 |

## 6. Folder structure

```
civicconnect/
├── docs/PLAN.md            ← this file
├── server/                 Express API
│   └── src/
│       ├── server.js       entry: connect DB, start listening
│       ├── app.js          express app: middleware + routes
│       ├── constants.js    roles, categories, statuses
│       ├── config/         env validation, DB connection
│       ├── models/         Mongoose schemas
│       ├── routes/         URL → middleware → controller
│       ├── controllers/    request handlers
│       ├── middleware/     auth, validation, errors
│       ├── validators/     Zod schemas
│       ├── services/       storage, AI, geocoding (Phase 2+)
│       ├── utils/
│       └── scripts/seed.js departments + admin user
└── client/                 React app (Vite)
    └── src/
        ├── main.jsx, App.jsx
        ├── lib/            API client, helpers
        ├── hooks/          useAuth etc.
        ├── components/     shared UI (layout, buttons, inputs)
        └── pages/          one file per screen
```

## 7. Phases

### Phase 1 — Foundation and auth
- [x] Folder structure, plan, `.gitignore`
- [x] Express app: security headers, CORS, JSON, cookies, request logging, error handling
- [x] Environment validation (server refuses to start with a bad `.env`)
- [x] User and Department models, seed script (4 departments + admin)
- [x] Register / login / logout / me, JWT cookie, `requireAuth`, `requireRole`, rate limiting
- [x] React app: router, layout, landing page, login, register, protected routes
- [x] **You:** create the MongoDB Atlas cluster and put its URI in `server/.env`
- [x] Run the seed, register and log in end-to-end

### Phase 2 — Report an issue
- [x] Issue model with `2dsphere` index
- [x] Storage driver: `local` (dev) and `firebase` (Firebase Admin SDK)
- [x] Photo upload (Multer, size/type limits, resize with sharp, metadata stripped)
- [x] Read GPS from photo EXIF (exifr), fall back to browser geolocation, draggable map pin
- [x] Reverse geocode to an address (Nominatim via our API: cached, 1 request/second)
- [x] "Report issue" form, "My reports" list, issue detail page with status timeline
- [x] Public map of issues (bounding-box query, open/fixed/all and type filters)
- [x] Category → department routing on submit (the AI suggestion comes in Phase 3)
- [ ] **You:** Firebase project on the Blaze plan, then set `STORAGE_DRIVER=firebase` (see README)

### Phase 3 — AI classification and routing
- [x] Gemini service: photo (+ optional text) → structured JSON suggestion, validated with Zod
- [x] `/analyze` endpoint; form pre-fills the fields the citizen hasn't touched, citizen can override
- [x] Category → department routing; "other", a confident AI disagreement or "not a street problem" → admin triage
- [x] Duplicate detection (`$geoNear`, 50 m, same category, open) + "affects me too" upvotes
- [x] Graceful fallback when the AI is off, slow or down: the citizen fills in the details
- [ ] **You:** Gemini API key in `server/.env`, then `npm run ai:check` (see README)

### Phase 4 — Tracking and officer workflow
- [x] Email service (Nodemailer; prints emails to the terminal without SMTP_URL)
- [x] Forgot password: email a one-time reset link (token hashed in the DB, expires in 30 minutes);
      a reset logs out other sessions
- [x] Officer accounts for now: `npm run officer:create` emails a "choose your password" link (72 h)
- [x] Officer queue (New / Being fixed / Fixed / Closed, sort by waiting time, severity, +1s, newest)
- [x] Status transitions with rules (`server/src/services/workflow.js`): officers only for their own
      department, a reason required to fix, close or reopen, safe when two people act at once
- [x] Resolution note + optional "after" photo
- [x] In-app notifications: the reporter on every change, +1 citizens when it's fixed

### Phase 5 — Admin dashboard
- [x] Stats: open, waiting for review, overdue, fixed in 30 days, average time to fix; reports by
      type; a table per department; new vs fixed per week for 12 weeks (hand-drawn SVG charts,
      each with a table view)
- [x] Map of open reports with marker clusters (Supercluster), overdue ones in red; overdue list
      (open > 7 days)
- [x] Review queue: send a report to a department and correct its type; move open reports between
      departments; the reporter is notified
- [x] Departments: add, rename, choose their types (one department per type), switch off
- [x] Officers: add (emails an invite), send a new link, change department, remove and restore access

### Phase 6 — Polish and ship
- [ ] API tests (Vitest + Supertest + mongodb-memory-server), a few component tests
- [ ] ESLint + Prettier, GitHub Actions CI
- [ ] Dockerfiles + docker-compose
- [ ] Deploy: client on Vercel, API on Render, DB on Atlas
- [ ] README with screenshots, architecture diagram, demo accounts

### Stretch ideas (pick one or two if time allows)
- Email notifications (Nodemailer) to the department and the citizen
- Heatmap layer of problem hotspots
- Refresh-token rotation instead of a single 7-day token
- PWA: install on phone, take the photo straight from the camera
- Multilingual UI (English / Hindi)

## 8. Accounts and keys you will need

| When | What | Where |
|---|---|---|
| Phase 1 | MongoDB Atlas free cluster → connection string | cloud.mongodb.com |
| Phase 2 | Firebase project on Blaze plan → service account JSON + bucket name | console.firebase.google.com |
| Phase 3 | Gemini API key | aistudio.google.com |
| Phase 6 | GitHub, Vercel, Render accounts | — |
