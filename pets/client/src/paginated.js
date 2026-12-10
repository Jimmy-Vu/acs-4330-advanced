// Inserting into or removing from a sorted, paginated list in the cache is tricky (page
// boundaries move, and every species has its own list). Instead, drop every cached paginated
// list (so a list that is not on screen is fetched fresh when visited again) and refetch the
// ones that are on screen. Eviction alone does not make active queries refetch.
export function evictPaginatedLists(cache) {
  cache.evict({ fieldName: 'petsPage' })
  cache.evict({ fieldName: 'petsConnection' })
}

export const REFETCH_PAGINATED = ['GetPetsPage', 'GetPetsConnection']
