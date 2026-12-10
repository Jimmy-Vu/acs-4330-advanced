# Pets server – DataLoader (Advanced Lesson 6)

## The N+1 problem

Nested resolvers (`Pet.shelter`, `Pet.createdBy`, `Shelter.pets`) run once per parent object.
For `pets { name shelter { name } }` that meant 1 query for the pets, then 1 `findOne` per pet for its shelter.

## The fix

`loaders.js` has three DataLoaders: `shelterById`, `userById` and `petsByShelterId`.
Calls to `.load(key)` in the same tick become one `$in` query. Each batch function returns one result per key,
in the same order as the keys (`null` for a missing record, `[]` for a shelter with no pets).

- Loaders are created in the `context` functions, so every HTTP request gets its own. A shared loader would serve
  stale data and could leak one user's data to another.
- Keys are strings (`.toString()`), because DataLoader compares keys with `===`.
- A WebSocket context lives as long as its subscription, so `petAdded` creates fresh loaders for every event.

Limitation: mutations do not clear loader caches. A single request that runs several mutations and re-reads
`shelter.pets` between them can see a list that was cached earlier in that request.

## Measured results

Counted with `mongoose.set('debug', true)`: every `Mongoose:` line is one database operation.
"Sample" rows use the current sample data (56 pets, all assigned to the 2 shelters, no users).
"Test" rows were measured earlier with temporary records added (116 pets, 22 shelters, 2 users), because the sample
data has no users and only two shelters. Those records have been removed.

| Query | Data | Before | After |
| --- | --- | --- | --- |
| `pets { name shelter { name } }` | sample | 57 | 2 |
| `shelters { name pets { name } }` | sample | 3 | 2 |
| `pets { name shelter { name } }` | test | 56 | 2 |
| `shelters { name pets { name } }` | test | 23 | 2 |
| `pets { name createdBy { email } }` | test | 49 | 2 |
| `pets { name shelter { name } createdBy { email } }` | test | 104 | 3 |
