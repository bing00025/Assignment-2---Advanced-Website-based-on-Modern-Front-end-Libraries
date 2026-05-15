# Expense Tracker

A Single-Page Application (SPA) for managing personal spending. Users can register, log their day-to-day expenses, see a live breakdown of where their money goes, and search across their records in real time. Administrators get a second set of tools for managing user accounts and reviewing an audit trail of every login, logout, and data change that has happened in the system.

The problem this solves: casual budgeters often give up on expense tracking because the tools feel heavy and the data feels siloed. This project keeps the interaction loop short (one page, live filtering, no reloads) and offers an administrator view so a household or a tutor can see what has been happening without digging through the database.

## Demo

Please see: ![Demo Video](https://github.com/bing00025/Assignment-2---Advanced-Website-based-on-Modern-Front-end-Libraries/blob/main/asset/Screen%20Recording%202026-05-15%20at%2018.48.05.mov)

## Technical stack

The project is split into three folders that can be reasoned about independently.

### Frontend: `react-frontend/`

- React 18 with functional components and hooks
- React Router 6 for client-side routing, so the browser never navigates away from `index.html`
- Bootstrap 5 and React-Bootstrap for the layout, typography, forms, and modals
- Bootstrap Icons for the iconography
- Axios for Hypertext Transfer Protocol (HTTP) calls with a shared instance that attaches the JSON Web Token (JWT) to every request
- Vite for the dev server, Hot Module Replacement, and the production build

Rationale for the state primitives used:

- `useReducer` in `AuthContext` because authentication moves through three linked pieces of state (status, token, user) and a reducer keeps the transitions explicit.
- `useState` on the page components for form fields and local list data, where a single setter is clearer than a reducer.
- `useRef` for the debounce timer in `useDebounce` and for the search input DOM node, so focus is preserved when the list re-renders.

### Backend: `flask-backend/`

- Python 3.10 or higher
- Flask 3 for the Representational State Transfer (REST) Application Programming Interface (API)
- Flask-Cors to allow the React dev server at `http://localhost:5173` to call the API at `http://localhost:5000`
- PyMongo 4 for MongoDB access, including aggregation pipelines for the dashboard
- bcrypt for password hashing with a per-user salt
- PyJWT for issuing and verifying tokens
- Waitress as the production Web Server Gateway Interface (WSGI) server
- python-dotenv so local overrides can live in `flask-backend/.env` without touching source

### Database: `mongodb-database/`

- MongoDB 7 running locally on the default port 27017
- Three collections: `users`, `expenses`, `user_activities` (see `mongodb-database/schema.md`)
- A Python seed script that is safe to re-run and loads deterministic sample data

## Prerequisites

Install these on your machine before running anything:

- Python 3.10 or higher. Download from [python.org/downloads](https://www.python.org/downloads/)
- Node.js 18 or higher. Download from [nodejs.org](https://nodejs.org/)
- MongoDB Community Server 7 or higher, running locally on port 27017
  - macOS: `brew tap mongodb/brew && brew install mongodb-community`
  - Start with: `brew services start mongodb/brew/mongodb-community`
  - Linux: follow the [official install guide](https://www.mongodb.com/docs/manual/administration/install-on-linux/)

## Setup

Run this once after downloading the project:

```bash
cd "Assignment 2"
./setup.sh
```

The script does five things and is safe to re-run:

1. Checks that Python 3.10 or higher and Node 18 or higher are installed.
2. Creates `flask-backend/.venv` and installs the pinned Python dependencies.
3. Runs `npm install` inside `react-frontend/`.
4. Starts MongoDB if it is not already running.
5. Seeds the database with a default admin, two sample users, and 15 sample expenses.

> Windows users: run the commands inside `setup.sh` manually in a terminal. Create the venv with `python -m venv flask-backend\.venv`, activate it with `flask-backend\.venv\Scripts\activate`, install with `pip install -r flask-backend\requirements.txt`, then `npm install` inside `react-frontend`, then `python mongodb-database\seed.py`.

## Run

Start both servers in one command:

```bash
./run.sh
```

- Frontend: [http://localhost:5173](http://localhost:5173)
- Backend API: [http://localhost:5000/api](http://localhost:5000/api)

The frontend dev server proxies every `/api/*` call to the backend, so you only need to open the frontend URL in your browser. Press Ctrl + C to stop both servers.

### Default credentials

The seed script creates these accounts:

| Username  | Password   | Role  |
| --------- | ---------- | ----- |
| `admin`   | `admin123` | admin |
| `demo`    | `demo123`  | user  |
| `student` | `demo123`  | user  |

Change them in production by setting `ADMIN_PASSWORD` and `USER_PASSWORD` in the environment before running the seed, or by logging in as admin and using the reset-password tool on the Manage users page.

## Folder structure

```
Assignment 2/
├── README.md                      <- this file
├── setup.sh                       <- one-time setup (venv, npm install, seed)
├── run.sh                         <- starts backend and frontend together
├── clean.sh                       <- wipes venv, node_modules, and the database
├── .gitignore
│
├── flask-backend/                 <- REST API, JWT auth, activity logging
│   ├── app.py                     <- Flask app factory, blueprint registration
│   ├── config.py                  <- env-driven config with sensible defaults
│   ├── db.py                      <- MongoDB client, connection, indexes
│   ├── auth.py                    <- bcrypt + pepper hashing, JWT, decorators
│   ├── requirements.txt           <- pinned Python dependencies
│   ├── .env.example               <- document env variables
│   ├── routes/
│   │   ├── auth_routes.py         <- register, login, logout, me
│   │   ├── expense_routes.py      <- CRUD + live search on expenses
│   │   ├── summary_routes.py      <- dashboard aggregation
│   │   ├── user_routes.py         <- admin-only user management
│   │   └── activity_routes.py     <- admin-only activity log
│   └── utils/
│       └── activity.py            <- shared log_activity helper
│
├── react-frontend/                <- single-page application, one index.html
│   ├── index.html                 <- the only HTML file in the project
│   ├── package.json               <- exact version pins
│   ├── vite.config.js             <- dev server, /api proxy
│   └── src/
│       ├── main.jsx               <- React root, Router, context providers
│       ├── App.jsx                <- shell: NavBar and route outlet
│       ├── styles.css             <- small amount of custom CSS
│       ├── api/client.js          <- Axios instance, token handling
│       ├── context/
│       │   ├── AuthContext.jsx    <- useReducer-backed auth state
│       │   └── ToastContext.jsx   <- app-wide toast queue
│       ├── hooks/useDebounce.js   <- 250ms debounce for live search
│       ├── components/
│       │   ├── NavBar.jsx
│       │   ├── ProtectedRoute.jsx
│       │   ├── LiveSearchBar.jsx
│       │   ├── ExpenseTable.jsx
│       │   ├── ExpenseFormModal.jsx
│       │   └── ConfirmDialog.jsx
│       └── pages/
│           ├── LoginPage.jsx
│           ├── RegisterPage.jsx
│           ├── ExpensesPage.jsx   <- list, live search, CRUD modal
│           ├── DashboardPage.jsx  <- summary cards and breakdowns
│           ├── AdminUsersPage.jsx <- role toggle, password reset, delete
│           └── AdminActivityPage.jsx <- filterable audit log
│
└── mongodb-database/              <- database assets
    ├── seed.py                    <- idempotent seeder, hashes default passwords
    ├── schema.md                  <- collection and index documentation
    ├── users_export.json          <- admin, demo, student
    ├── expenses_export.json       <- 15 sample expenses across categories
    └── user_activities_export.json <- small starter audit trail
```

## Features

- Authentication with username and password, with passwords stored as bcrypt hashes (per-user salt) and a server-side pepper.
- Role-based access control: regular users see their own data only; administrators have an extra navigation section for user management and the activity log.
- Live search that filters the expense table as you type, using a 250ms debounce to keep traffic reasonable.
- Full CRUD on three entities: `users`, `expenses`, and `user_activities`.
- Dashboard with total spend, transaction count, average per transaction, a per-category breakdown with proportional progress bars, and a monthly trend table.
- Admin view of every user, with one-click role toggle, password reset, and cascading delete that also removes the user's expenses and activity entries.
- Admin activity log with filters for user, action type, and date range, plus pagination.
- Single-page routing: React Router handles every path transition client side; the browser never loads a second HTML file.
- Toast notifications, empty states, and loading spinners across every asynchronous interaction.
- Responsive layout that works on mobile as well as desktop.

## API reference

All responses are JSON. Every endpoint under `/api/expenses`, `/api/summary`, `/api/users`, and `/api/activities` requires an `Authorization: Bearer <token>` header.

| Method | Path                    | Auth         | Purpose                                    |
| ------ | ----------------------- | ------------ | ------------------------------------------ |
| POST   | `/api/auth/register`    | public       | Create a new user and return a token       |
| POST   | `/api/auth/login`       | public       | Exchange credentials for a token           |
| POST   | `/api/auth/logout`      | user         | Log the logout event                       |
| GET    | `/api/auth/me`          | user         | Return the current user                    |
| GET    | `/api/expenses`         | user         | List expenses (supports `q`, `category`, `sort`) |
| POST   | `/api/expenses`         | user         | Create an expense                          |
| PUT    | `/api/expenses/<id>`    | user         | Update an expense                          |
| DELETE | `/api/expenses/<id>`    | user         | Delete an expense                          |
| GET    | `/api/summary`          | user         | Aggregated dashboard data                  |
| GET    | `/api/users`            | admin        | List every user                            |
| PATCH  | `/api/users/<id>`       | admin        | Change role, reset password, edit email    |
| DELETE | `/api/users/<id>`       | admin        | Delete the user and cascade their data     |
| GET    | `/api/activities`       | admin        | Filtered, paginated activity log           |
| GET    | `/api/health`           | public       | Report database status                     |

## Security notes

- Passwords are hashed with bcrypt at work factor 12 after being concatenated with a server-side pepper read from `PEPPER_SECRET`. The salt sits inside the bcrypt hash and defeats rainbow-table attacks. The pepper is never stored in the database, so a leaked users collection alone is not enough to crack passwords offline.
- Tokens use the HS256 algorithm and expire after 12 hours by default (`JWT_EXPIRES_MIN`). Logout removes the token from the browser and records an audit event; revocation is not server-enforced, which is acceptable for this assignment's scope.
- Role checks are centralised in the `@token_required` and `@admin_required` decorators in `flask-backend/auth.py`. No route inlines a role check, so there is no drift.
- Input validation runs on every mutating endpoint and returns structured 4xx responses.
- Sensitive defaults in `config.py` are placeholders; production deployments should override `JWT_SECRET` and `PEPPER_SECRET` via environment variables.
- No credentials or tokens are committed to the repository.

## Reproducibility

- Python dependencies are pinned with `==` in `flask-backend/requirements.txt`.
- Frontend dependencies use exact versions (no caret or tilde ranges) in `package.json`, and `package-lock.json` is committed after the first `npm install`.
- Seed data uses fixed dates, amounts, and pre-generated object identifiers. Re-running `seed.py` replaces each document by id, so the database is always in the same state after a seed.
- `setup.sh` is idempotent: it skips creating the venv if it already exists, skips `npm install` if `node_modules` is present and in sync with the lockfile, and only seeds if MongoDB can be reached.
- `run.sh` releases the backend and frontend ports before binding them, so a stale process from an earlier run does not block a restart.
- `clean.sh` wipes the venv, `node_modules`, and drops the `expense_tracker` database for a guaranteed fresh rebuild.

## Workload allocation

Completed as an individual submission. Every file in `flask-backend/`, `react-frontend/`, and `mongodb-database/` was authored by the sole submitter. A per-file author header is out of scope for an individual project; the git history records incremental work on the same identity for traceability.

### Files by area (individual)

| Area | What is included |
| --- | --- |
| Backend | `flask-backend/app.py`, `config.py`, `db.py`, `auth.py`, `routes/*.py`, `utils/*.py`, `requirements.txt`, `.env.example` |
| Frontend | `react-frontend/index.html`, `package.json`, `package-lock.json`, `vite.config.js`, and everything under `react-frontend/src/` |
| Data and tooling | `mongodb-database/*` (schema, seed script, JSON exports), `setup.sh`, `run.sh`, `clean.sh`, root `.gitignore` |

## Submission (Canvas)

Subject brief: *Assignment 2 — Advanced Website based on Modern Front-end Libraries* (see `doc/` for the PDF). You will typically submit:

1. **Public GitHub repository** — Push this project and paste the URL in Canvas. The repository should contain the source code, the database exports under `mongodb-database/`, and this `README.md`. Do not commit `.env` or secrets.
2. **Demo video (one per group; ≤3 minutes)** — Record the running application in a browser and show registration or login, live expense search, the dashboard, and admin features (user management and the activity log). Focus on the frontend and behaviour; do not use the recording to show your editor, database shell, or raw source (those are reviewed in the repo).

After cloning, run `./setup.sh` then `./run.sh` on a machine with Python 3.10+, Node 18+, and MongoDB 7+ as described above.

## Known limitations

- Vite does not support project paths that contain a hash (`#`) character. Keep the `Assignment 2` folder in a path without `#` when running `./setup.sh` and `./run.sh`. When submitting, unzip the project into a normal directory such as `~/Projects/expense-tracker` and everything will start cleanly.

## Troubleshooting

- If the frontend shows a spinner that never resolves, open the browser DevTools Network tab and check whether calls to `/api/auth/me` are failing. A red `503` means MongoDB is not running; start it with `brew services start mongodb/brew/mongodb-community` and reload.
- If `setup.sh` reports `mongosh not found`, install MongoDB Community Server and the shell, then re-run.
- If port 5000 or 5173 is already in use, `run.sh` tries to release it automatically. If that fails, identify the culprit with `lsof -i :5000` and stop it manually.
- If logins fail after changing `PEPPER_SECRET`, remember that every stored password hash is tied to the pepper that was active when the hash was created. Change the pepper and everyone must reset their password.
