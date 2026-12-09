import { useState } from 'react'
import { useQuery } from '@apollo/client/react'
import { GET_PETS_CONNECTION } from './queries.js'

export default function PetFeed() {
  const [species, setSpecies] = useState('') // '' means all species
  const { data, error, fetchMore } = useQuery(GET_PETS_CONNECTION, {
    variables: { first: 10, species: species || undefined },
  })
  // data is empty while the list loads (also briefly after a mutation clears the cached list)
  const connection = data?.petsConnection

  return (
    <section>
      <select value={species} onChange={e => setSpecies(e.target.value)} aria-label="Filter by species">
        <option value="">all species</option>
        <option>cat</option>
        <option>dog</option>
        <option>bird</option>
        <option>rabbit</option>
        <option>other</option>
      </select>
      {error && <p>Error: {error.message}</p>}
      {!connection && !error && <p>Loading...</p>}
      {connection && (
        <>
          <ul>
            {connection.edges.map(({ node }) => <li key={node.id}>{node.name} ({node.species})</li>)}
          </ul>
          {connection.edges.length === 0 && <p>No pets found.</p>}
          {connection.pageInfo.hasNextPage && (
            <button onClick={() => fetchMore({ variables: { after: connection.pageInfo.endCursor } })}>
              Load more
            </button>
          )}
        </>
      )}
    </section>
  )
}
