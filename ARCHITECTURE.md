# ARCHITECTURE.md — Technical Architecture & AI Context Guide

## 1. Architectural Overview
**RoutineFlow** is a full-stack MVC web application built with **Node.js**, **Express.js**, **MongoDB (Mongoose)**, and **EJS** (styled with Tailwind CSS via CDN and visualized with Chart.js via CDN). It is designed to run identically in two environments:
1. **Local Development (`server.js`)**: Standard long-running Express HTTP server (`app.listen`).
2. **Serverless Production (`api/index.js` + `vercel.json`)**: Exports the Express `app` instance for Vercel's `@vercel/node` runtime without binding a port.

---

## 2. Directory & Responsibility Map

| Path | Layer | Responsibility |
| :--- | :--- | :--- |
| `config/db.js` | Infrastructure | Serverless-safe cached Mongoose connection (`global.mongoose`). Reuses active connections across warm invocations and avoids pool exhaustion. |
| `models/Task.js` | Model | Defines `Task` schema, enums (`CATEGORIES`, `PRIORITIES`, `STATUSES`), local timezone `YYYY-MM-DD` normalization (`getLocalDateString`, `normalizeScheduledDate`), and compound indexes (`{ scheduledDate: 1, status: 1 }`, `{ scheduledDate: 1, category: 1 }`). |
| `controllers/taskController.js` | Controller | Handles `renderDashboard`, `getTasksJson`, `createTask`, `updateTask`, `updateTaskStatus`, and `deleteTask`. Supports content negotiation (`wantsJson`) for both SSR redirects and AJAX JSON responses. |
| `controllers/analyticsController.js` | Controller | Executes MongoDB `$match` + `$group` aggregation pipelines for Daily, Weekly (last 7 days), and Monthly (with category breakdown) reports. |
| `routes/taskRoutes.js` | Router | Maps HTTP verbs and URLs to controller functions. |
| `views/` | View (EJS) | Server-rendered templates (`index.ejs`, `analytics.ejs`) sharing reusable partials (`head.ejs`, `navbar.ejs`, `footer.ejs`). |
| `public/js/main.js` | Client JS | Handles non-blocking `fetch()` calls for `PATCH /tasks/:id/status`, `PUT /tasks/:id`, `DELETE /tasks/:id`, live DOM/progress bar updates, and Chart.js initialization. |
| `public/css/style.css` | Styles | Lightweight custom transitions complementing Tailwind CSS. |
| `app.js` | App Core | Configures EJS, JSON/URL-encoded body parsers, `method-override`, static assets, per-request DB connection guard, routes, 404, and global error handler. |

---

## 3. Data Model & Timezone Normalization
To avoid UTC off-by-one date bugs (e.g., `2026-12-03T23:30:00` local time shifting to the next day in UTC via `toISOString()`), `scheduledDate` is stored as a normalized `YYYY-MM-DD` string in the local timezone:
- `getLocalDateString(date)` formats `YYYY-MM-DD` using `getFullYear()`, `getMonth() + 1`, and `getDate()`.
- `normalizeScheduledDate(input)` ensures any incoming `Date` or string is normalized to `YYYY-MM-DD`.
- Storing `scheduledDate` as an indexed `YYYY-MM-DD` string also enables exact-match queries for Daily reports, lexicographical range queries (`$gte` / `$lte`) for Weekly reports, and prefix regex queries (`^YYYY-MM-`) for Monthly reports.

---

## 4. API & Route Contract

| Method | Endpoint | Response Type | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | HTML (EJS) | Main dashboard with daily summary, task creation form, filters, and status-grouped task cards. |
| `GET` | `/analytics` | HTML (EJS) | Progress Analytics dashboard with Daily, Weekly (Chart.js bar), and Monthly (Chart.js doughnut + table) reports. |
| `GET` | `/api/tasks` | JSON | Query tasks by optional `date`, `status`, `category` plus calculated `summary`. |
| `GET` | `/api/analytics` | JSON | Returns `{ daily, weekly, monthly }` aggregation results for a reference `date`. |
| `POST` | `/tasks` | Redirect / JSON | Creates a new task. |
| `PUT` | `/tasks/:id` | Redirect / JSON | Updates task fields (`title`, `description`, `category`, `priority`, `scheduledDate`, `timeSlot`). |
| `PATCH` | `/tasks/:id/status` | JSON | One-click status toggle (`Pending`, `Completed`, `Missed`) returning updated task and recalculated `summary`. |
| `DELETE` | `/tasks/:id` | Redirect / JSON | Permanently removes a task and returns recalculated `summary`. |

---

## 5. Extending the Application
- **Adding a new category or priority**: Update `CATEGORIES` or `PRIORITIES` in `models/Task.js`; all controllers, views, and analytics aggregations read from these exported constants dynamically.
- **Adding user authentication**: Attach a `userId` `ObjectId` field to `taskSchema`, add an auth middleware in `app.js`, and scope `buildTaskFilter` and `computeAnalyticsData` by `req.user._id`.
