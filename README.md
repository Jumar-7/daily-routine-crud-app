# RoutineFlow — Daily Routine & Task Progress Tracker

A production-ready, responsive full-stack **Daily Routine & Task Progress Tracker** built with **Node.js**, **Express.js**, **MongoDB (Mongoose)**, **EJS**, **Tailwind CSS (CDN)**, and **Chart.js (CDN)** for the Web Programming Lab Assignment (*"Creating a CRUD Application in Node.js"*).

---

## Features

- **Full CRUD Operations:**
  - **Create (`POST /tasks`):** Add routine tasks with title, optional description, category (`Study`, `Work/Freelancing`, `Personal`, `Health`), priority (`High`, `Medium`, `Low`), local-timezone `scheduledDate`, and `timeSlot`.
  - **Read (`GET /`, `GET /api/tasks`):** View tasks grouped into **Pending (Remaining)**, **Completed**, and **Missed (Could Not Complete)**, with filters for **Date**, **Status**, and **Category**.
  - **Update (`PUT /tasks/:id`, `PATCH /tasks/:id/status`):** One-click status toggles without page reload, plus a full Edit modal for modifying task details.
  - **Delete (`DELETE /tasks/:id`):** Permanent deletion with confirmation prompt and live progress recalculation.
- **Progress Analytics Dashboard (`GET /analytics`, `GET /api/analytics`):**
  - **Daily Report:** Total tasks, Completed, Remaining (Pending), Missed, and live Completion Percentage bar.
  - **Weekly Report:** Last 7 days stacked bar chart (Chart.js) comparing Completed, Pending, and Missed tasks.
  - **Monthly Report:** Current month's total tasks, overall completion rate, and category-wise breakdown (Chart.js doughnut chart + table).
- **Strict MVC & Serverless-Ready:** Clean separation of `models/`, `views/`, `controllers/`, `routes/`, and cached MongoDB connection (`config/db.js`) with Vercel support (`api/index.js`, `vercel.json`).

---

## Project Structure

```text
├── api/
│   └── index.js                # Vercel serverless entry point
├── config/
│   └── db.js                   # Cached MongoDB connection helper
├── controllers/
│   ├── taskController.js       # CRUD business logic & validation
│   └── analyticsController.js  # Daily, Weekly, Monthly MongoDB aggregations
├── models/
│   └── Task.js                 # Mongoose schema, indexes & date normalization
├── routes/
│   └── taskRoutes.js           # Express routes (SSR + JSON API)
├── views/
│   ├── partials/               # head.ejs, navbar.ejs, footer.ejs
│   ├── index.ejs               # Main routine dashboard & task list
│   └── analytics.ejs           # Progress Analytics & Chart.js reports
├── public/
│   ├── css/style.css           # Custom styles
│   └── js/main.js              # AJAX status toggle, modal, delete & charts
├── tests/
│   └── app.test.js             # Unit & route verification tests
├── app.js                      # Express app configuration
├── server.js                   # Local development server
├── vercel.json                 # Vercel routing configuration
├── .env.example                # Environment variable template
├── .gitignore
├── ARCHITECTURE.md
└── README.md
```

