# QuickResume

QuickResume is a React resume builder with a Node API. People can create their own account, generate resumes and cover letters, save them, choose a resume style, and manage their profile. Passwords are stored as salted scrypt hashes. Sessions use random, HTTP-only cookies. Resume and cover-letter database queries are always scoped to the signed-in user's ID.

## Run locally

Requires Node.js 22.13 or newer.

1. Copy `.env.example` to `.env`. Keep `.env` private and never commit it.
2. Set `OPENAI_API_KEY` and a PostgreSQL `DATABASE_URL` in `.env`. The API key and database URL are only read by the server.
3. In a terminal at the project root, run `npm run server` and leave it running.
4. In a second terminal, run `npm start` and open `http://localhost:3000`.
5. Choose **Create an account** to register. Each account gets its own private resumes and cover letters.

The server creates the PostgreSQL tables on startup. If you have data in the old `data/folio.sqlite`, set `FOLIO_DB_PATH` to that file if it is in a different location, then run `npm run migrate:postgres` once after setting `DATABASE_URL`. The migration keeps the SQLite file unchanged and can be rerun safely.

## Features

- Email and password registration, sign-in, sign-out, and password changes
- Per-account private saved resumes and cover letters
- Seven selectable resume styles: Classic, Editorial, Split, Green Sidebar, Timeline, Simple Serif, and Compact, shown beside the preview
- AI resume and cover-letter drafting, with PDF download
- PostgreSQL storage for user profiles, sessions, resumes, and cover letters

## Deploying

Deploy this as one Node web service: the Node server serves both the built React app and API from the same origin. Use `npm ci && npm run build` as the build command and `npm run server` as the start command. The host must provide Node.js 22.13 through 24. Use Neon for managed PostgreSQL; the app service's local filesystem is not used for user data.

Set these values in the host's server-side environment. Never add the API key to the frontend or commit it to Git.

- `NODE_ENV=production`
- `OPENAI_API_KEY` set to your API key
- `DATABASE_URL` set to the Neon connection string (keep it private)
- `APP_ORIGIN` is optional for the default Render URL; set it to the exact public HTTPS origin only if you use a custom domain

Before deployment, create a Neon database, set its `DATABASE_URL` locally, and run `npm run migrate:postgres` to copy your existing accounts and documents. Then deploy and set `DATABASE_URL` and `OPENAI_API_KEY` in the hosting dashboard. Do not put secrets in `REACT_APP_*` variables or commit them. Existing sessions are not migrated, so users sign in again after deployment. The health-check endpoint is `/api/health`.

Use HTTPS in production. The session cookie is HTTP-only and marked Secure when `NODE_ENV=production`. Do not put the API key in a `REACT_APP_*` variable.
