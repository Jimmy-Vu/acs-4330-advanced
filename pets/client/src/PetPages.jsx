import { useState } from 'react'
import { useQuery } from '@apollo/client/react'
import { GET_PETS_PAGE } from './queries.js'

const PAGE_SIZE = 10

export default function PetPages() {
  const [page, setPage] = useState(0)
  const { data, previousData, loading, error } = useQuery(GET_PETS_PAGE, {
    variables: { limit: PAGE_SIZE, offset: page * PAGE_SIZE },
  })
  const result = (data ?? previousData)?.petsPage
  const totalPages = result ? Math.max(1, Math.ceil(result.total / PAGE_SIZE)) : 1

  // If pets were deleted and the current page no longer exists, go back to the last page
  if (result && page > totalPages - 1) setPage(totalPages - 1)

  if (error) return <p>Error: {error.message}</p>
  if (!result) return <p>Loading...</p>

  return (
    <section style={{ opacity: loading ? 0.5 : 1 }}>
      <ul>
        {result.items.map(pet => <li key={pet.id}>{pet.name} ({pet.species})</li>)}
      </ul>
      <button onClick={() => setPage(p => p - 1)} disabled={page === 0}>Prev</button>
      <span> Page {page + 1} of {totalPages} ({result.total} pets) </span>
      <button onClick={() => setPage(p => p + 1)} disabled={!result.hasMore}>Next</button>
    </section>
  )
}
