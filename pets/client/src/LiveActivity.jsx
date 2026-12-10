import { useState } from 'react'
import { useSubscription } from '@apollo/client/react'
import { PET_ADDED } from './queries.js'

export default function LiveActivity() {
  const [species, setSpecies] = useState('') // '' means every species
  const { data, loading, error } = useSubscription(PET_ADDED, {
    variables: { species: species || undefined },
  })

  return (
    <section>
      <select value={species} onChange={e => setSpecies(e.target.value)} aria-label="Listen for species">
        <option value="">all species</option>
        <option>cat</option>
        <option>dog</option>
        <option>bird</option>
        <option>rabbit</option>
        <option>other</option>
      </select>
      {error && <p>Live updates unavailable: {error.message}</p>}
      {!error && (loading || !data) && <p>Listening for new pets...</p>}
      {!error && data && <p>Just added: {data.petAdded.name} the {data.petAdded.species}</p>}
    </section>
  )
}
