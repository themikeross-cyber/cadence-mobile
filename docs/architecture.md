# Cadence architecture

This is the Day 1 architecture for Cadence Mobile, the Week 7 capstone. It describes the app as it runs today, not a redesign.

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
  Quotes["dummyjson.com"]

  App -->|"JSON, no token: signup, login, verify, reset"| AuthRoutes
  App -->|"JSON plus Authorization: Bearer JWT"| AuthMW
  App -->|"GET /api/weather with city or lat and lon"| Weather
  App -->|"GET /uploads/:file to show a task photo"| Files
  App -->|"GET /quotes/random from the browser"| Quotes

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
- **Weather** is a public API route. The server calls OpenWeatherMap with the app's key and returns `{ city, temperature, description }`. The client may send a city name or coordinates from the device or browser geolocation.
- **Task photos** are stored as files on the API server and served from `/uploads`. The file path is saved on the task as `imageUrl`. The frontend prefixes that path with the API origin when it displays the image.
- **Quote of the day** does not go through the API. The tab bar fetches `https://dummyjson.com/quotes/random` from the browser.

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

Today and Calendar already create and edit tasks through the API (`title` and `dueDate` / `done`). When the form still collects notes, a repeat rule, or a time, those values stay on the device or are dropped: `postTask` may send `scheduledTime` in the JSON body, but the server ignores unknown fields, and the list view maps `dueDate` to a `YYYY-MM-DD` date only. Theme, the daily reminder time, and skipped days also live in AsyncStorage, not in MongoDB.

Older on-device tasks from before server sync can still sit in AsyncStorage. The Stats tab and the notification banner still read that local list, not `serverTasks`.

## API design

Base URL in production: `https://cadence-mobile-express1.onrender.com`.

Route prefixes are mixed, and this is intentional in the current code: auth and tasks are mounted at the root (`/signup`, `/tasks`), while profile, weather, image upload, and the old hello routes are mounted at `/api`.

Unless noted, request and response bodies are JSON. Protected routes require `Authorization: Bearer <JWT>`. Auth routes (`/signup`, `/login`, `/verify`, `/verify-email`, `/forgot-password`, `/reset-password`) are limited to 5 requests per minute per client (skipped in tests); they return 429 `{ error: "Too many attempts. Try again in a minute." }`.

A Task object in a response is the Mongoose document: `_id`, `title`, `done`, `project` (usually absent), `dueDate` (if set), `userId`, `imageUrl` (if set), `createdAt`, `updatedAt`. `GET /tasks` and `GET /tasks/:id` also populate `userId` to `{ _id, email, name, role }`.

| Method | URL | Auth | Request | Success | Error responses |
| --- | --- | --- | --- | --- | --- |
| GET | `/` | Public | None | 200 `{ status: "ok", service: "Cadence API" }` | — |
| GET | `/api/hello` | Public | None | 200 `{ message: "hello" }` | — |
| GET | `/api/time` | Public | None | 200 `{ now: "<ISO timestamp>" }` | — |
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

The app is an Expo Router tree. `TaskProvider` and `ThemeProvider` wrap the stack, so every screen can read `useTasks()` and `useTheme()`. The JWT is not stored in React state. It lives in AsyncStorage (`auth-token`) and is attached by `apiFetch` (and by the `postTask` helper) as `Authorization: Bearer <token>`. `apiFetch` also sends the user to `/login` and clears the token on a 401.

Server tasks live in `TaskProvider` as `serverTasks`. Today, Calendar, and task detail read that list. Mutations (`toggleServerTask`, `updateServerTask`, `deleteServerTask`) update the list first, send the request, and roll back to a snapshot taken before `setState` if the request fails. The provider also reloads `GET /tasks` when a tab gains focus, when the app or browser window becomes active, and when the user pulls to refresh.

```mermaid
flowchart TD
  Root["RootLayout"]
  Root --> Shell["GestureHandlerRootView and SafeAreaProvider"]
  Shell --> TP["TaskProvider<br/>serverTasks, leftover local tasks, settings"]
  TP --> Theme["ThemeProvider"]
  Theme --> Stack["Expo Router Stack"]

  Stack --> Login["login"]
  Stack --> Signup["signup"]
  Stack --> Forgot["forgot-password"]
  Stack --> Verify["verify"]
  Stack --> Reset["reset-password"]
  Stack --> Account["account / My Account"]
  Stack --> Tabs["tabs group"]
  Stack --> Detail["task/id"]

  Tabs --> Guard["If no JWT, redirect to /login"]
  Guard --> Calendar["Calendar tab, route index"]
  Guard --> Today["Today tab, route /today"]
  Guard --> Stats["Stats tab"]
  Guard --> Settings["Settings tab"]
  Tabs --> TabBar["Custom tab bar plus QuoteOfTheDay"]

  Calendar --> CalUI["NotificationBanner, CalendarMonth, TaskRow, EmptyState, TaskFormSheet"]
  Today --> TodayUI["InstallBanner, WeatherPanel, ProgressRing, TaskRow, EmptyState, TaskFormSheet"]
  Settings --> SetUI["ConfirmDialog, link to My Account"]
  Detail --> DetUI["Task photo upload, ConfirmDialog, TaskFormSheet"]
  Login --> Brand["CadenceBrand"]
  Signup --> Brand
  Forgot --> Brand
  Verify --> Brand
  Reset --> Brand
```

`InstallBanner` reads a `beforeinstallprompt` event that is captured once at app load in `src/data/installPrompt.ts`. `TaskRow` and the task detail screen both use `ConfirmDialog` before a delete, because deleting a server task is permanent.

### Where each screen calls the API

| Screen or component | Endpoints it uses |
| --- | --- |
| `login` | `POST /login`. On success it stores the JWT, makes a warm `GET /tasks`, and routes to `/today`. |
| `signup` | `POST /signup` with `{ email, password, name }` (name is derived from the email local part). |
| `verify` | `GET /verify?token=...` using the `token` query from the email link. |
| `forgot-password` | `POST /forgot-password` with `{ email }`. |
| `reset-password` | `POST /reset-password` with `{ token, password }`. |
| `(tabs)` layout | No API call. It reads the stored JWT and redirects to `/login` when it is missing. `QuoteOfTheDay` in the tab bar calls `https://dummyjson.com/quotes/random` directly. |
| Today | On focus and pull-to-refresh: `GET /tasks?limit=100&page=...` (paged in `fetchServerTasks`). Create: `POST /tasks`. Toggle complete, through `TaskProvider`: `PUT /tasks/:id` with `{ done }`. Delete, through `TaskRow`: `DELETE /tasks/:id`. `WeatherPanel`: `GET /api/weather`. |
| Calendar | Same task load, create, toggle, and delete as Today. Search is done in the client against `serverTasks`, not the API `search` query. |
| Stats | No API call. It currently reads leftover on-device `tasks` from AsyncStorage, not `serverTasks`. |
| Settings | No API call. Theme, reminder, export, and "Clear tasks" all use device storage. "My Account" opens `/account`. Sign out clears the JWT and goes to `/login`. The daily reminder is scheduled on the device with Expo Notifications. |
| `account` | `GET /api/me`, `PATCH /api/me`, `POST /api/me/password`. |
| `task/[id]` | Edit: `PUT /tasks/:id` with `{ title, dueDate }`. Complete: `PUT /tasks/:id` with `{ done }`. Delete: `DELETE /tasks/:id`. Photo: `POST /api/tasks/:id/image`. It does not call `GET /tasks/:id`; it looks the task up in `serverTasks` (or, as a fallback, in leftover local tasks). |

`GET /`, `GET /api/hello`, `GET /api/time`, `GET /tasks/:id`, and `POST /verify-email` exist on the server and are not called by the current frontend.
