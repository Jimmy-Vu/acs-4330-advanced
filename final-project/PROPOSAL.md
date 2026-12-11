# Final Project Proposal: Language Learning Tracker

## 1. What the app does

A language learning tracker that lets users add the languages they are studying, set an hours goal for each, and log, edit and delete their study sessions.

## 2. Types and fields

```graphql
type User {
  id: ID!
  email: String!
}

type Language {
  id: ID!
  name: String!
  goalHours: Int!
  owner: User!
  sessions: [StudySession!]!
}

type StudySession {
  id: ID!
  language: Language!
  duration: Int!        # minutes
  activity: String!     # e.g. "Flashcards", "Podcast", "Conversation"
  date: String!         # ISO 8601 date string
}

type AuthPayload {
  token: String!
  user: User!
}

type StudySessionPage {
  items: [StudySession!]!
  total: Int!
  hasMore: Boolean!
}
```

The `User` model also stores a bcrypt password hash. It is never exposed in the schema.

## 3. Relationships

- `Language` → `User` (each language has one owner)
- `Language` → `[StudySession]` (each language has many study sessions)
- `StudySession` → `Language` (each session belongs to one language)

Data is stored by reference (a `StudySession` holds a `language` ID and a `Language` holds an `owner` ID) and joined by nested resolvers.

A session has no owner field of its own. Its owner is the owner of its language.

## 4. Queries

```graphql
type Query {
  me: User
  languages: [Language!]!
  language(id: ID!): Language
  studySessions(offset: Int = 0, limit: Int = 10): StudySessionPage!
  studySession(id: ID!): StudySession
}
```

- All queries except `me` require login and return only the current user's data.
- `me` returns `null` when logged out.
- `studySessions` lists sessions across all of the user's languages, newest first (sorted by `date` descending, then `_id` descending for a stable order). The page size is capped at 50.

## 5. Mutations

```graphql
type Mutation {
  register(email: String!, password: String!): AuthPayload!
  login(email: String!, password: String!): AuthPayload!
  addLanguage(name: String!, goalHours: Int!): Language!
  addStudySession(languageId: ID!, duration: Int!, activity: String!, date: String!): StudySession!
  updateStudySession(id: ID!, duration: Int, activity: String, date: String): StudySession!
  deleteStudySession(id: ID!): Boolean!
}
```

- `addLanguage`, `addStudySession`, `updateStudySession` and `deleteStudySession` require login (`UNAUTHENTICATED` otherwise).
- **Ownership rule:** a user can only add sessions to their own languages and only edit or delete their own sessions (`FORBIDDEN` otherwise).
- Mongoose validation: valid unique email, password minimum length, non-empty language name, `goalHours >= 1`, `duration` between 1 and 1440 minutes, non-empty `activity`, valid `date`.

## 6. Final project requirements

| Requirement | How the proposal covers it |
|---|---|
| Express at `/graphql`, MongoDB with Mongoose | Apollo Server on Express; 3 models (`User`, `Language`, `StudySession`) |
| 2+ models, 1+ relationship, nested resolvers | `Language.owner`, `Language.sessions`, `StudySession.language` |
| Authentication | `register`, `login`, `me`; bcrypt password hashes; JWT verified in context |
| Mutations require login, plus an authorization rule | All four data mutations require login; ownership is enforced on sessions and languages |
| Pagination with a capped page size | `studySessions` offset pagination, stable sort, limit capped at 50; page controls in the client |
| Subscription **or** DataLoader | **DataLoader** (no subscription): `StudySession.language` uses a per-request batch loader, so a page of sessions loads its languages in one query instead of one per session. Query counts will be measured before and after. |
| React + Vite + Apollo Client | Login, register and logout; token sent on every request; loading and error states; protected actions hidden when logged out |
| Every mutation updates the UI without a refresh | `addLanguage` and `addStudySession` refetch, `deleteStudySession` evicts from the cache, and `updateStudySession` updates the normalized cache |
| At least one optimistic mutation | `updateStudySession` |
| Deployment, env vars, docs | Server on Render, client on Vercel; secrets in env vars with `.env` never committed; `VITE_` variables for server URLs; `PLAN.md` and `README.md` added during implementation |

Out of scope: external APIs, charts, achievements, social features, subscriptions, and editing or deleting languages.
