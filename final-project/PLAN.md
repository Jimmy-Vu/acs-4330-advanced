# Plan: Language Learning Tracker

The approved scope is in [PROPOSAL.md](PROPOSAL.md). This file records the decisions made while building it.

## Types and relationships

| Model | Fields |
|---|---|
| `User` | `email` (unique, lowercase), `passwordHash` |
| `Language` | `name`, `goalHours`, `owner` → `User` |
| `StudySession` | `language` → `Language`, `duration` (minutes), `activity`, `date` |

Every relationship is a **reference** (an ObjectId), resolved by a nested resolver:

- `Language.owner` → `User`: a user has many languages, and ownership checks only need the ID.
- `StudySession.language` → `Language` (resolved with a DataLoader) and `Language.sessions` → `[StudySession]`: sessions are not embedded in the language document because they grow without limit. They are also listed across all languages, paginated, and edited one at a time, which is simpler as their own collection.
- A session has no `owner` field. Its owner is the owner of its language, so there is one source of truth for ownership. The cost is one extra language lookup per ownership check.

**Indexes:** `User.email` (unique), `Language.owner`, `StudySession.language`. These back the login lookup, "my languages", and "sessions of my languages".

**Validation (Mongoose):** required fields, valid email format, `goalHours` 1–10000, `duration` 1–1440, `name` ≤ 50 and `activity` ≤ 100 characters, valid `date`.

## Authentication and authorization

- `register`, `login`, `me`. Passwords are hashed with bcrypt. The JWT (7 days) is verified in the context function, and an invalid token gives `user: null` without throwing.
- Every query except `me`, and every mutation except `register` and `login`, requires login (`UNAUTHENTICATED`).
- **Ownership rule:** only the owner of a language can add sessions to it, and only that owner can edit or delete its sessions (`FORBIDDEN`; `NOT_FOUND` for a missing record). Queries only return the caller's own data, and other users' records read as `null`.
- Login does not reveal whether the email or the password was wrong.

## Pagination

`studySessions(offset, limit)` returns `{ items, total, hasMore }`. I chose **offset pagination** because users jump between numbered pages and one user's session log stays small. Its weakness is that rows inserted or deleted while paging shift the pages, which is acceptable here. The sort is `date` descending, then `_id` descending, so the order is stable. The limit is clamped to 1–50 and a negative offset is treated as 0.

## Client cache

| Mutation | Cache approach | Why |
|---|---|---|
| `register` / `login` / logout | `resetStore()` | clears one user's data before the next user sees the page |
| `addLanguage` | `cache.modify` + `writeFragment` | the language list is a plain list in creation order, so the new item goes at the end |
| `addStudySession` | `refetchQueries` | a new session's page and position depend on the date sort, and `total` changes |
| `updateStudySession` | **optimistic** response; the normalized cache updates the row by `id`; refetch afterwards | immediate feedback. The refetch is there because editing the date can move the row. A failure rolls the row back and shows an error |
| `deleteStudySession` | `cache.evict` + `gc` + `refetchQueries` | removes the entity everywhere, then refetches so the page refills and `total` is correct |

The session list uses `fetchPolicy: 'cache-and-network'`, so a page that was cached earlier is refetched when it is revisited, and `previousData` keeps the old page visible while the next one loads.

## DataLoader

Nested resolvers that query the database:

| Resolver | Loader? | Reason |
|---|---|---|
| `StudySession.language` | **yes** (`languageById`) | a page of sessions would otherwise run one query per session |
| `Language.owner` | no | always the current user, and the client never requests it |
| `Language.sessions` | no | the client never requests it for a list of languages |

The loader is created in the context function, so each request gets its own and nothing is shared between users. Keys are strings, and the batch function returns results in key order (`null` for a missing ID).

**Measured query counts**, using `mongoose.set('debug', true)` and counting the `Mongoose:` lines each request printed. "Before" is a temporary copy of the server whose `StudySession.language` resolver used `Language.findById`. Both servers returned identical responses. The data was temporary: 1 user, 5 languages and 50 sessions, removed afterwards.

| Query | Before | After |
|---|---|---|
| `studySessions(limit: 10) { items { activity language { name } } }` | 13 | 4 |
| `studySessions(limit: 50) { items { activity language { name } } }` | 53 | 4 |
| `studySessions(limit: 50) { items { activity } }` (no nested field, control) | 3 | 3 |
| `languages { name }` (control) | 1 | 1 |

Without the loader the cost is 3 queries plus one per session, and with it the cost is 3 plus one batched lookup. The 3 are one for the user's language IDs, one for the page, and one for the total.

## Known limitations

- Validation errors reach the client with the Mongoose message (it is readable) but the code `INTERNAL_SERVER_ERROR`.
- Languages cannot be edited or deleted, and `goalHours` is stored and shown but not used for any progress calculation. Both are outside the approved scope.
- A row keeps its last update or delete error message until that row is changed again.
- Offset pages shift if sessions are added or deleted from another window.
