# Cadence architecture

This document describes Cadence Mobile as shipped at the end of Week 7, starting from the Day 1 design.

- Frontend: Expo Router (React Native + web) in this repo, deployed on Vercel at [https://www.cadencemobile.app](https://www.cadencemobile.app).
- Backend: Express + Mongoose in [themikeross-cyber/express-server-1](https://github.com/themikeross-cyber/express-server-1), deployed on Render at `cadence-mobile-express1.onrender.com`.
- Database: MongoDB Atlas. Only the API opens a database connection.

The required full-stack loop — accounts, email verification, protected task CRUD, and a deployed frontend and API — is already live, so the two remaining build days are for polish and stretch work. Project is in the database schema but has no live routes; it is marked as planned stretch work so it is not mistaken for a current feature.

## System diagram

The app never talks to MongoDB, Resend, or OpenWeatherMap directly. Browsers and phones call the Express API over HTTPS. The API checks CORS against the allowed frontend origins, reads a JWT from the `Authorization` header on protected routes, and is the only process that queries the database or sends mail.

```mermaid
flowchart TD
  subgraph Client["Cadence frontend on Vercel"]
    App["Expo Router app<br/>www.cadencemobile.app"]
    Store["AsyncStorage on the device<br/>JWT, theme, reminder settings,<br/>leftover on-device tasks"]
    App --- Store
  end

  subgraph API["Express API on Render"]
    Edge["CORS, JSON parser, request log"]
    AuthRoutes["Public auth routes<br/>POST /signup, POST /login<br/>GET /verify, password reset<br/>rate limit: 5 requests per minute"]
    Weather["GET /api/weather<br/>public"]
    Files["GET /uploads/:file<br/>static task photos"]
    AuthMW["requireAuth middleware<br/>Authorization: Bearer JWT"]
    Tasks["Task routes under /tasks"]
    Me["Profile routes under /api/me"]
    Image["POST /api/tasks/:id/image"]
    Edge --> AuthRoutes
    Edge --> Weather
    Edge --> Files
    Edge --> AuthMW
    AuthMW --> Tasks
    AuthMW --> Me
    AuthMW --> Image
  end

  DB[("MongoDB Atlas")]
  Resend["Resend"]
  OWM["OpenWeatherMap"]
  Quotes["local list<br/>src/data/quotes.ts"]

  App -->|"JSON, no token: signup, login, verify, reset"| AuthRoutes
  App -->|"JSON plus Authorization: Bearer JWT"| AuthMW
  App -->|"GET /api/weather with city or lat and lon"| Weather
  App -->|"GET /uploads/:file to show a task photo"| Files
  App -->|"picked by date, no network call"| Quotes

  AuthRoutes -->|"verification and reset emails"| Resend
  AuthRoutes -->|"read and write User"| DB
  Tasks -->|"Task queries always include userId"| DB
  Me -->|"read and update the signed-in User"| DB
  Image -->|"set Task.imageUrl"| DB
  Image -->|"write the file to the server uploads folder"| Files
  Weather -->|"current weather request plus API key"| OWM
```

What travels on the important arrows:

- **Auth requests** are JSON (`email`, `password`, `name`, or a verification or reset token). They are public but rate limited. On success, login returns a JWT that expires in one hour.
- **Protected requests** send that JWT as `Authorization: Bearer <token>`. `requireAuth` verifies it and sets `req.user.id` from the token's `sub` (or `id`) claim. A missing, malformed, or expired token returns 401.
- **Database queries** are made only by the API. Task and image handlers always include `{ _id, userId }` for a single record, or `{ userId }` for a list. A miss returns 404 with `{ error: "Not found" }`, the same body whether the id is unknown or belongs to someone else.
- **Emails** go out through Resend. Signup and login-resend use a verification link (`FRONTEND_URL/verify?token=...`). Forgot-password uses a reset link (`FRONTEND_URL/reset-password?token=...`).
- **Weather** is a public API route. The server calls OpenWeatherMap with the app's key and returns `{ city, temperature, description }`. The client sends a saved city, or coordinates saved after the user taps Use my location. Opening Today does not request geolocation.
- **Task photos** are stored as files on the API server and served from `/uploads`. The file path is saved on the task as `imageUrl`. The frontend prefixes that path with the API origin when it displays the image.
- **Quote of the day** does not go through the API. Today's list footer reads a local curated list in `src/data/quotes.ts`, picked by date, with no network call.

There is no Project router. Local notifications (the daily reminder) are scheduled on the device with Expo Notifications and never hit the server.

## Data model

Taken from the Mongoose models in the API repo. `createdAt` and `updatedAt` are added by Mongoose `timestamps: true`. Passwords are hashed with bcrypt (cost 12) in a User `pre("save")` hook; the API never stores a plaintext password.

### Collections

| Entity | Field | Type | Rules |
| --- | --- | --- | --- |
| User | `_id` | ObjectId | Primary key |
| User | `email` | String | Required, unique, stored lowercase and trimmed |
| User | `password` | String | Required, min length 8, stored as a hash |
| User | `name` | String | Required, trimmed |
| User | `address` | String | Optional, default `""`, max length 200 |
| User | `interests` | String | Optional, default `""`, max length 1000. The profile API accepts a list or a comma-separated string and stores a comma-separated string. |
| User | `role` | String | Enum `user` or `admin`, default `user`. Included in the JWT. There are no admin-only routes yet. |
| User | `emailVerified` | Boolean | Default `false`. Login is rejected until this is true. |
| User | `verificationToken` | String | Optional. Cleared after a successful verify. |
| User | `verificationExpires` | Date | Optional. Verification links last 24 hours. |
| User | `resetToken` | String | Optional. Cleared after a successful reset. |
| User | `resetExpires` | Date | Optional. Reset links last 1 hour. |
| User | `createdAt`, `updatedAt` | Date | Automatic |
| Task | `_id` | ObjectId | Primary key |
| Task | `title` | String | Required, trimmed. The task routes also enforce 1 to 200 characters. |
| Task | `done` | Boolean | Default `false` |
| Task | `project` | ObjectId, ref Project | Optional. **Planned (stretch S2), not wired up.** No live route reads or writes this field. |
| Task | `dueDate` | Date | Optional. Create and update reject a value that is not a valid date. |
| Task | `userId` | ObjectId, ref User | **Required owner.** Every task query is filtered by this field. |
| Task | `imageUrl` | String | Optional. Set by the image upload route, usually a path like `/uploads/<file>`. |
| Task | `createdAt`, `updatedAt` | Date | Automatic |
| Project | `_id` | ObjectId | Primary key |
| Project | `name` | String | Required, trimmed |
| Project | `description` | String | Optional |
| Project | `active` | Boolean | Default `true` |
| Project | `owner` | ObjectId, ref User | **Required owner.** |
| Project | `createdAt`, `updatedAt` | Date | Automatic |

### Relationships

- One User owns many Tasks, through `Task.userId`.
- One User would own many Projects, through `Project.owner`.
- One Project would have many Tasks, through `Task.project`.
- The second and third lines are schema only. There is no Project endpoint, and live task handlers do not set `project`.

```mermaid
erDiagram
  USER ||--o{ TASK : "userId"
  USER ||--o{ PROJECT : "owner planned stretch, not wired up"
  PROJECT ||--o{ TASK : "project planned stretch, not wired up"

  USER {
    ObjectId _id PK
    String email UK "required unique lowercase"
    String password "required hashed min length 8"
    String name "required"
    String address "optional max 200"
    String interests "optional max 1000"
    String role "enum user or admin, default user"
    Boolean emailVerified "default false"
    String verificationToken
    Date verificationExpires
    String resetToken
    Date resetExpires
    Date createdAt
    Date updatedAt
  }

  TASK {
    ObjectId _id PK
    String title "required"
    Boolean done "default false"
    ObjectId project FK "optional ref Project, not used by live routes"
    Date dueDate "optional"
    ObjectId userId FK "required owner, ref User"
    String imageUrl "optional"
    Date createdAt
    Date updatedAt
  }

  PROJECT {
    ObjectId _id PK
    String name "required"
    String description "optional"
    Boolean active "default true"
    ObjectId owner FK "required owner, ref User"
    Date createdAt
    Date updatedAt
  }
```

### Fields the frontend keeps on the device only

The React Native `Task` type still has `notes`, `repeat` (`none` / `daily` / `weekdays`), and `scheduledTime`. Those fields are **not** in the Mongoose Task model. The create and update APIs do not accept them.

The form collects only the title. On Calendar, the selected day is sent as `dueDate`. On Today, the due date is today. Notes, repeat, and time are hidden and parked in [FUTURE.md](../FUTURE.md).

Theme, the daily reminder time, and skipped days live in AsyncStorage, not in MongoDB. Stats reads `serverTasks` from `TaskProvider`. Older on-device tasks can still sit in AsyncStorage; the notification banner still reads that local list for reminders.

## API design

Base URL in production: `https://cadence-mobile-express1.onrender.com`.

Route prefixes are mixed, and this is intentional in the current code: auth and tasks are mounted at the root (`/signup`, `/tasks`), while profile, weather, image upload, and the old hello routes are mounted at `/api`.

Unless noted, request and response bodies are JSON. Protected routes require `Authorization: Bearer <JWT>`. Auth routes (`/signup`, `/login`, `/verify`, `/verify-email`, `/forgot-password`, `/reset-password`) are limited to 5 requests per minute per client (skipped in tests); they return 429 `{ error: "Too many attempts. Try again in a minute." }`.

A Task object in a response is the Mongoose document: `_id`, `title`, `done`, `project` (usually absent), `dueDate` (if set), `userId`, `imageUrl` (if set), `createdAt`, `updatedAt`. `GET /tasks` and `GET /tasks/:id` also populate `userId` to `{ _id, email, name, role }`.

| Method | URL | Auth | Request | Success | Error responses |
| --- | --- | --- | --- | --- | --- |
| GET | `/` | Public | None | 200 `{ status: "ok", service: "Cadence API" }` | — |
| GET | `/api/weather` | Public | Query: `city`, or both `lat` and `lon` | 200 `{ city, temperature, description }` | 400 city or coordinates required, or both lat and lon required; 502 weather service error or unavailable; 504 timeout (5 seconds) |
| POST | `/signup` | Public | `{ email, password, name }` | 201 `{ message, id, email, name }` | 400 validation (email, password at least 8 characters, name); 409 `{ error: "Email already registered." }`; 500 if the verification email cannot be sent (the new user is deleted so a retry can reuse the email) |
| POST | `/login` | Public | `{ email, password }` | 200 `{ token, user: { id, email, name, role } }` | 401 `{ error: "Invalid email or password" }`; 403 `{ error, needsVerification: true }` if the email is not verified (a new link is emailed unless one was sent in the last 5 minutes) |
| GET | `/verify` | Public | Query: `token` | 200 `{ message: "Email verified" }` | 400 missing, invalid, or expired token |
| POST | `/verify-email` | Public | `{ token }` | 200 `{ message: "Email verified" }` | 400 missing, invalid, or expired token |
| POST | `/forgot-password` | Public | `{ email }` | 200 `{ message: "If that email is registered, a password reset message has been sent." }` (same body whether the email exists or not) | 400 `{ error: "Email is required" }` |
| POST | `/reset-password` | Public | `{ token, password }` | 200 `{ message: "Password reset" }` | 400 missing token, password shorter than 8 characters, or invalid/expired token |
| GET | `/api/me` | Protected | None | 200 `{ name, email, address, interests }` where `interests` is a string array | 401 bad or missing token; 404 `{ error: "Account not found" }` |
| PATCH | `/api/me` | Protected | `{ name?, address?, interests? }` (`interests` may be a string or an array; at most 20 tags, 40 characters each) | 200 the same public profile shape as GET | 400 validation; 401; 404 |
| POST | `/api/me/password` | Protected | `{ currentPassword, newPassword }` | 200 `{ message: "Password changed" }` | 400 current password required, new password shorter than 8 characters, or current password incorrect; 401; 404 |
| GET | `/tasks` | Protected | Query, all optional: `done` (`true` or `false`), `search` (case-insensitive title match, regex-escaped), `page` (default 1), `limit` (default 20, max 100), `sort` (default `-createdAt`) | 200 `{ tasks, total, page, limit }` | 400 invalid `done`, `page`, or `limit`; 401 |
| GET | `/tasks/:id` | Protected | Path: task id | 200 the task | 400 invalid id format; 401; 404 `{ error: "Not found" }` if missing or not owned by the caller |
| POST | `/tasks` | Protected | `{ title, dueDate? }` | 201 the created task (`done` defaults to false) | 400 title required / not a string / empty / over 200 characters, or `dueDate` not a valid date; 401 |
| PUT | `/tasks/:id` | Protected | `{ title?, done?, dueDate? }` — any combination. `dueDate` is applied only when it is a non-empty string; a null or empty value is ignored, so this route cannot clear a date. | 200 the updated task | 400 same title and done rules as create, or `dueDate` not a valid date; 401; 404 `{ error: "Not found" }` |
| DELETE | `/tasks/:id` | Protected | Path: task id | 200 `{ message: "Task deleted" }` | 400 invalid id format; 401; 404 `{ error: "Not found" }` |
| POST | `/api/tasks/:id/image` | Protected | Multipart form field `image` (PNG, JPEG, or WEBP, max 5 MB) | 200 the updated task, including `imageUrl` | 400 missing file, file too large, wrong type, or invalid id; 401; 404 `{ error: "Not found" }` |
| GET | `/uploads/:file` | Public | Path: stored filename | 200 the image bytes | 404 if the file is not on disk |

There are no `/projects` routes. Project exists only in the data model, as planned stretch work.

## Component tree

The app is an Expo Router tree. `TaskProvider` and `ThemeProvider` wrap the stack, so every screen can read `useTasks()` and `useTheme()`.

`/` is the tabs `index` route, and it redirects to `/today`. Calendar is `/calendar` (`calendar.tsx`). Today, Calendar, Stats, and Settings are the tabs. Account and `task/[id]` are stack screens outside the tab group.

`RequireAuth` wraps the `(tabs)` layout, account, and `task/[id]`. The auth screens (login, signup, verify, forgot-password, and reset-password) are public.

On a phone, and on web narrower than 1024px, navigation is a bottom tab bar. On web at 1024px or wider, the same tabs are a left sidebar. `ScreenColumn` sets the content width: full width with a 32px horizontal buffer on desktop web (768px and up), and 420 on the auth screens.

```mermaid
flowchart TD
  Root["app/_layout root"]
  Root --> TP["TaskProvider<br/>task and settings state"]
  TP --> Theme["ThemeProvider<br/>light or dark"]
  Theme --> Stack["Stack navigator"]
  Stack --> Auth["Public auth screens<br/>ScreenColumn 420"]
  Auth --> Login["login<br/>POST /login"]
  Auth --> Signup["signup<br/>POST /signup"]
  Auth --> Verify["verify<br/>email link"]
  Auth --> Forgot["forgot-password<br/>POST /forgot-password"]
  Auth --> Reset["reset-password<br/>POST /reset-password"]
  Stack --> TabsGate["RequireAuth"]
  TabsGate --> Tabs["tabs layout<br/>sidebar on web at 1024px and wider<br/>bottom tab bar otherwise"]
  Tabs --> Index["index<br/>redirect to /today"]
  Tabs --> Today["Today"]
  Tabs --> Calendar["Calendar<br/>/calendar"]
  Tabs --> Stats["Stats<br/>reads serverTasks"]
  Tabs --> Settings["Settings"]
  Today --> Install["InstallBanner"]
  Today --> Weather["WeatherPanel<br/>GET /api/weather via the backend"]
  Today --> Ring["ProgressRing"]
  Today --> TodayRows["TaskRow<br/>overdue and today"]
  Today --> TodayEmpty["EmptyState"]
  Today --> TodaySheet["TaskFormSheet<br/>POST /tasks"]
  Today --> Quote["QuoteOfTheDay<br/>in the list footer<br/>local list src/data/quotes.ts<br/>picked by date, no network call"]
  Calendar --> CalMonth["CalendarMonth"]
  Calendar --> CalRows["TaskRow"]
  Calendar --> CalEmpty["EmptyState"]
  Calendar --> CalSheet["TaskFormSheet<br/>POST /tasks"]
  Calendar --> Notes["NotificationBanner"]
  Stats --> StatsEmpty["EmptyState"]
  Stack --> AccountGate["RequireAuth"]
  AccountGate --> Account["account<br/>GET and update /api/me<br/>POST /api/me/password"]
  Stack --> DetailGate["RequireAuth"]
  DetailGate --> Detail["task id<br/>GET /tasks/id when not already loaded<br/>photo upload"]
  Detail --> Confirm["ConfirmDialog"]
  Detail --> DetailSheet["TaskFormSheet"]
```

`InstallBanner` reads a `beforeinstallprompt` event that is captured once at app load in `src/data/installPrompt.ts`. `TaskRow` and the task detail screen both use `ConfirmDialog` before a delete, because deleting a server task is permanent.

### Where state lives

- `TaskProvider` holds the shared state: `serverTasks`, the loading and error flags, and settings. Settings are the theme, the reminder time, and skipped days, saved on the device with `AsyncStorage`.
- `ThemeProvider` turns the chosen theme into colors.
- The JWT is stored by `authToken.ts` in `AsyncStorage`. The weather panel's last city is stored the same way.
- Local UI state stays in each screen: Calendar's selected month, day, and search, sheet open or closed, and form fields.

### Where calls happen

- Every protected call goes through `apiFetch`, which adds the Bearer token.
- `TaskProvider` loads tasks through `fetchServerTasks` (`GET /tasks?limit=100&page=N`). It loads on start and again when the window regains focus. It also handles toggle, edit, and delete on `/tasks/:id`.
- Today and Calendar create tasks themselves (`POST /tasks`). Account and task detail call the endpoints labeled in the diagram.
- The auth screens call the API directly, since they have no token yet.

### Where each screen calls the API

| Screen or component | Endpoints it uses |
| --- | --- |
| `login` | `POST /login`. On success it stores the JWT, makes a warm `GET /tasks`, and routes to `/today`. |
| `signup` | `POST /signup` with `{ email, password, name }` (name is derived from the email local part). |
| `verify` | `GET /verify?token=...` using the `token` query from the email link. |
| `forgot-password` | `POST /forgot-password` with `{ email }`. |
| `reset-password` | `POST /reset-password` with `{ token, password }`. |
| `(tabs)` layout | No API call. `RequireAuth` reads the stored JWT and redirects to `/login` when it is missing. `/` redirects to `/today`. The tab bar does not fetch a quote. |
| Today | On focus and pull-to-refresh: `GET /tasks?limit=100&page=...` (paged in `fetchServerTasks`). Create: `POST /tasks` with the title and today's date. Toggle complete, through `TaskProvider`: `PUT /tasks/:id` with `{ done }`. Delete, through `TaskRow`: `DELETE /tasks/:id`. `WeatherPanel`: `GET /api/weather` for a saved city or saved coordinates; the location API runs only after Use my location. `QuoteOfTheDay` in the list footer reads a local curated list in `src/data/quotes.ts`, picked by date, with no network call. |
| Calendar | Same task load, create, toggle, and delete as Today. Create sends the title and the selected day's date. Search is done in the client against `serverTasks`, not the API `search` query. `NotificationBanner` schedules reminders on the device and does not call the API. |
| Stats | On focus: `GET /tasks?limit=100&page=...` through `reloadServerTasks`. The streak, the last 7 days, and the month read `serverTasks`. Empty state when that list is empty. |
| Settings | No API call. Theme and the daily reminder use device storage. "My Account" opens `/account`. Sign out clears the JWT and goes to `/login`. The daily reminder is scheduled on the device with Expo Notifications. |
| `account` | `GET /api/me`, `PATCH /api/me`, `POST /api/me/password`. |
| `task/[id]` | If the task is not already in `serverTasks`: `GET /tasks/:id`. Edit: `PUT /tasks/:id` with `{ title, dueDate }`. Complete: `PUT /tasks/:id` with `{ done }`. Delete: `DELETE /tasks/:id`. Photo: `POST /api/tasks/:id/image`. |

`GET /` and `POST /verify-email` exist on the server and are not called by the current frontend.

## What changed since the Day 1 design

- Task routes now return 404 for a task you do not own, and the unguarded `/users` routes were removed, because the security pen test showed auth middleware alone was not enough.
- The routes for logging in, editing a task, and forgot-password now check the input before any database call, so a bad request never reaches the database.
- Uploaded photos get random `crypto.randomUUID()` filenames so the names cannot be guessed.
- CORS reads a comma list of the two real Vercel origins (`www.cadencemobile.app` and the original `vercel.app` URL) instead of one origin, because a custom domain was added.
- The weather panel asks for location only when the user taps "Use my location" instead of on page load, because a cold walkthrough flagged the prompt appearing too early.
- Projects stayed planned stretch work and were never wired up.
- The outside quote service was replaced with a local list because it was slow and returned off-tone quotes the app couldn't filter.

## Key decisions and why

### One codebase for web and mobile

**Decision.** The client is one Expo Router app. `package.json` starts at `expo-router/entry`, depends on `react-native-web`, and has a `web` script. The screens in `src/app` are what the phone runs and what `expo start --web` serves. The web export is a single bundle (`app.json` sets `web.output` to `single`) and is deployed on Vercel.

**Why.** Navigation, screens, and data loading are written once. The Vercel site and the native app are the same tree, so a task flow does not have a separate web version.

### A separate Express and MongoDB API on Render

**Decision.** Accounts and tasks are stored in MongoDB Atlas and reached only through the Express API on Render (`cadence-mobile-express1.onrender.com`). The app sends HTTPS JSON to that API. It does not open a database connection, and it does not use a backend-as-a-service client SDK.

**Why.** Signup, login, per-user task queries, email, and the weather key all run in this API, with secrets in the server environment. The phone and the browser only hold a token and the JSON the API returns.

### JWT auth, one-hour expiry, stored on the device

**Decision.** `POST /login` signs a JWT with `process.env.JWT_SECRET` and `expiresIn: "1h"`. The payload is `sub` (the user id), `email`, and `role`. The login screen saves that string with `saveAuthToken`, which writes AsyncStorage key `auth-token`. Later calls send `Authorization: Bearer` through `apiFetch`. Sign-out deletes the key. The client does not keep its own expiry timer.

**Why.** The server stops accepting the token after an hour. AsyncStorage is available on web and on the device, so the same save, load, and clear functions cover both. A copied token is useless once that hour is up, and signing out removes it immediately.

### TaskProvider is the server task list

**Decision.** `serverTasks` lives in `TaskProvider`. Today, Calendar, Stats, and task detail read it with `useTasks()`. Today, Calendar, and Stats call `reloadServerTasks` in `useFocusEffect`, which is the load when a screen opens. On web, the provider also calls `refreshServerTasks` on `window` `focus` and when `document.visibilityState` becomes `visible`. On a phone it does that when `AppState` becomes `active`. `refreshServerTasks` returns without a request when no token is stored.

**Why.** Every screen that shows tasks reads one list, so a toggle or delete updates the same state the other screens use. Loading again when the screen or the window comes forward picks up creates and edits made elsewhere without a separate cache.

### RequireAuth wraps the protected screens

**Decision.** `RequireAuth` wraps the `(tabs)` layout, `account`, and `task/[id]`. It loads the stored token. Until that read finishes it renders an empty full-screen view. If no token is stored it redirects to `/login`. Login, signup, verify, forgot-password, and reset-password are outside that wrapper.

**Why.** A signed-out visitor should land on login, not on Today or a task. The check is only that a token string is stored. The API still returns 401 when the token is missing, altered, or past its hour.

### The server calls OpenWeatherMap

**Decision.** `WeatherPanel` requests `GET /api/weather` with a saved city, or with `lat` and `lon`. `routes/weather.js` on the API adds `process.env.OWM_KEY`, calls OpenWeatherMap, and returns `{ city, temperature, description }`. The weather route is public. The client never puts an OpenWeatherMap key in the request.

**Why.** The key stays in the Render environment. A person reading the web bundle or the app binary does not get a key they can spend against OpenWeatherMap.

### Full-width layout, sidebar at 1024, auth forms at 420

**Decision.** On web at a window width of 1024 or more, the tab layout renders `CadenceSidebar` and sets `tabBarPosition` to `left`. Below that, and on a phone, it uses the bottom tab bar. `ScreenColumn` goes full width with 32px of horizontal padding on web at 768 and up. Login, signup, verify, forgot-password, and reset-password pass `maxWidth={420}`, so those screens stay a 420-wide column at every width.

**Why.** A wide browser keeps the same four tabs and gives the task list the rest of the width. The sign-in and reset forms stay a narrow column so the fields do not stretch across the page.
