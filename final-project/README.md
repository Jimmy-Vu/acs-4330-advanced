# Language Learning Tracker

A small full-stack GraphQL app for tracking the languages you are studying and logging your study sessions. Built for the ACS 4330 Advanced final project. See [PROPOSAL.md](PROPOSAL.md) for the approved scope and [PLAN.md](PLAN.md) for design decisions and DataLoader measurements.

## Live app

| | |
|---|---|
| Client | not deployed yet |
| Server | not deployed yet |
| Test account | not created yet. It will be added here after deployment |

## Features

- Register, log in and log out (bcrypt-hashed passwords, JWT)
- Add languages with an hours goal
- Add, edit and delete study sessions (optimistic edit)
- Paginated session list (offset pagination, page size capped at 50)
- Ownership: you can only see and change your own languages and sessions
- DataLoader batches the `StudySession.language` lookups (13 queries down to 4 for a 10-session page; see PLAN.md)

**Stack:** React 19 + Vite + Apollo Client 4 · Apollo Server 5 on Express 5 at `/graphql` · MongoDB (Mongoose 9) · DataLoader

## Run locally

Requires Node 20.19+ and a MongoDB database (for example a free Atlas cluster).

**Server**

```sh
cd final-project/server
npm install
cp .env.example .env     # then fill in the values
npm run dev              # http://localhost:4000/graphql
```

| Variable | Meaning |
|---|---|
| `MONGO_URI` | MongoDB connection string, ending in the database name (`/language-tracker`) |
| `JWT_SECRET` | long random string used to sign tokens |
| `CLIENT_ORIGIN` | the one browser origin allowed by CORS (`http://localhost:5173` locally) |
| `PORT` | optional, defaults to 4000 (hosts set it automatically) |

Generate a secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

**Client**

```sh
cd final-project/client
npm install
cp .env.example .env
npm run dev              # http://localhost:5173
```

| Variable | Meaning |
|---|---|
| `VITE_GRAPHQL_URL` | the server's GraphQL URL (`http://localhost:4000/graphql` locally) |

Other scripts: `npm run lint` and `npm run build` (client).

`.env` files are gitignored. Never commit real credentials.

## Deploy

1. **Database:** in Atlas, create a database user and allow network access from your host (for example `0.0.0.0/0` for a hosted server).
2. **Server (Render or similar):** create a Web Service from this repo with root directory `final-project/server`, build command `npm install`, start command `npm start`. Set `MONGO_URI`, `JWT_SECRET` and `CLIENT_ORIGIN` (the client's URL, with no trailing slash). The host provides `PORT`.
3. **Client (Vercel, Netlify or similar):** root directory `final-project/client`, build command `npm run build`, output directory `dist`. Set `VITE_GRAPHQL_URL` to `https://<your-server>/graphql` **before building**, because Vite bakes it in at build time.
4. After the client URL is known, set `CLIENT_ORIGIN` on the server to match it and redeploy the server. Then fill in the live URLs and test account above.
