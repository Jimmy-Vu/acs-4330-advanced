import { useState } from 'react'
import { gql } from '@apollo/client'
import { useQuery, useMutation } from '@apollo/client/react'
import { GET_PETS, ADD_PET, UPDATE_PET, DELETE_PET, ME } from './queries.js'
import Auth from './Auth.jsx'
import PetPages from './PetPages.jsx'
import PetFeed from './PetFeed.jsx'

// Inserting into or removing from a sorted, paginated list in the cache is tricky (page
// boundaries move, and every species has its own list). Instead, drop every cached paginated
// list (so a list that is not on screen is fetched fresh when visited again) and refetch the
// ones that are on screen. Eviction alone does not make active queries refetch.
function evictPaginatedLists(cache) {
  cache.evict({ fieldName: 'petsPage' })
  cache.evict({ fieldName: 'petsConnection' })
}
const REFETCH_PAGINATED = ['GetPetsPage', 'GetPetsConnection']

export default function App() {
  const { data, loading, error } = useQuery(GET_PETS)
  const { data: meData } = useQuery(ME)
  const me = meData?.me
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
                  createdBy {
                    id
                  }
                }
              `,
            })
            return [...existing, newRef]
          },
        },
      })
      evictPaginatedLists(cache)
    },
    refetchQueries: REFETCH_PAGINATED,
  })
  // No update function: the response includes the id, so the cached Pet is updated automatically
  // everywhere (including the paginated lists). The offset pages are sorted by name, though, so
  // refetch them in case the renamed pet moved to another page.
  const [updatePet, { error: updateError }] = useMutation(UPDATE_PET, {
    refetchQueries: ['GetPetsPage'],
  })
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
      evictPaginatedLists(cache)
      cache.gc()
    },
    refetchQueries: REFETCH_PAGINATED,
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
            // The server sets createdBy from the token; the optimistic pet needs it too,
            // or the cached GetPets list would be missing a field for the new pet.
            createdBy: { __typename: 'User', id: me.id },
          },
        },
      })
      setName('')
    } catch {
      // addError is set; the optimistic pet has been removed
    }
  }

  const handleRename = async (id, newName) => {
    try {
      await updatePet({ variables: { id, name: newName } })
    } catch {
      // updateError is set; the cached name was never changed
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

  // Same rule as the server: the creator or an admin can change a pet
  const canEdit = (pet) => me && (pet.createdBy?.id === me.id || me.role === 'admin')

  return (
    <main>
      <h1>Pets</h1>
      <Auth />
      {me ? (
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
      ) : (
        <p>Log in to add pets.</p>
      )}
      {addError && <p role="alert">Could not add pet: {addError.message}</p>}
      {updateError && <p role="alert">Could not rename pet: {updateError.message}</p>}
      {deleteError && <p role="alert">Could not delete pet: {deleteError.message}</p>}
      <h2>All pets</h2>
      {loading && <p>Loading...</p>}
      {error && <p>Error: {error.message}</p>}
      <ul>
        {data?.pets.map(pet => {
          const pending = pet.id.startsWith('temp-')
          return (
            <li key={pet.id} style={{ opacity: pending ? 0.5 : 1 }}>
              {pet.name} ({pet.species})
              {canEdit(pet) && (
                <>
                  <form
                    style={{ display: 'inline' }}
                    onSubmit={(e) => {
                      e.preventDefault()
                      const newName = new FormData(e.target).get('name').trim()
                      if (newName && newName !== pet.name) {
                        handleRename(pet.id, newName)
                      }
                    }}
                  >
                    <input name="name" defaultValue={pet.name} aria-label={`Rename ${pet.name}`} disabled={pending} />
                    <button disabled={pending}>Rename</button>
                  </form>
                  <button onClick={() => handleDelete(pet.id)} disabled={pending}>Delete</button>
                </>
              )}
            </li>
          )
        })}
      </ul>
      <h2>Pages (offset pagination)</h2>
      <PetPages />
      <h2>Feed (cursor pagination)</h2>
      <PetFeed />
    </main>
  )
}
