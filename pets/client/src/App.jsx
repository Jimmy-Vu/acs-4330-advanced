import { useState } from 'react'
import { gql } from '@apollo/client'
import { useQuery, useMutation } from '@apollo/client/react'
import { GET_PETS, ADD_PET, UPDATE_PET, DELETE_PET } from './queries.js'

export default function App() {
  const { data, loading, error } = useQuery(GET_PETS)
  const [addPet, { error: addError }] = useMutation(ADD_PET, {
    update(cache, { data }) {
      cache.modify({
        fields: {
          pets(existing = []) {
            const newRef = cache.writeFragment({
              data: data.addPet,
              fragment: gql`
                fragment NewPet on Pet {
                  id
                  name
                  species
                }
              `,
            })
            return [...existing, newRef]
          },
        },
      })
    },
  })
  // No update function: the response includes the id, so the cached Pet is updated automatically
  const [updatePet] = useMutation(UPDATE_PET)
  const [deletePet, { error: deleteError }] = useMutation(DELETE_PET, {
    update(cache, _result, { variables }) {
      // During an optimistic update, cache.evict can't remove an entity from the base cache
      // (it returns false), so also drop the pet from the cached list. That is what makes the
      // optimistic delete appear instantly, and it is rolled back if the mutation fails.
      cache.modify({
        fields: {
          pets(existing = [], { readField }) {
            return existing.filter(ref => readField('id', ref) !== variables.id)
          },
        },
      })
      cache.evict({ id: cache.identify({ __typename: 'Pet', id: variables.id }) })
      cache.gc()
    },
  })
  const [name, setName] = useState('')
  const [species, setSpecies] = useState('cat')

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      await addPet({
        variables: { name, species },
        optimisticResponse: {
          addPet: {
            __typename: 'Pet',
            id: `temp-${Date.now()}`,
            name,
            species,
          },
        },
      })
      setName('')
    } catch {
      // addError is set; the optimistic pet has been removed
    }
  }

  const handleDelete = async (id) => {
    try {
      await deletePet({
        variables: { id },
        optimisticResponse: { deletePet: true },
      })
    } catch {
      // deleteError is set; the optimistic delete has been rolled back
    }
  }

  if (loading) return <p>Loading...</p>
  if (error) return <p>Error: {error.message}</p>

  return (
    <main>
      <h1>Pets</h1>
      <form onSubmit={handleSubmit}>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Name" required />
        <select value={species} onChange={e => setSpecies(e.target.value)}>
          <option>cat</option>
          <option>dog</option>
          <option>bird</option>
          <option>rabbit</option>
          <option>other</option>
        </select>
        <button>Add Pet</button>
      </form>
      {addError && <p role="alert">Could not add pet: {addError.message}</p>}
      {deleteError && <p role="alert">Could not delete pet: {deleteError.message}</p>}
      <ul>
        {data.pets.map(pet => {
          const pending = pet.id.startsWith('temp-')
          return (
            <li key={pet.id} style={{ opacity: pending ? 0.5 : 1 }}>
              {pet.name} ({pet.species})
              <form
                style={{ display: 'inline' }}
                onSubmit={(e) => {
                  e.preventDefault()
                  const newName = new FormData(e.target).get('name').trim()
                  if (newName && newName !== pet.name) {
                    updatePet({ variables: { id: pet.id, name: newName } })
                  }
                }}
              >
                <input name="name" defaultValue={pet.name} aria-label={`Rename ${pet.name}`} disabled={pending} />
                <button disabled={pending}>Rename</button>
              </form>
              <button onClick={() => handleDelete(pet.id)} disabled={pending}>Delete</button>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
