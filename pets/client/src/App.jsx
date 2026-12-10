import { useState } from 'react'
import { gql } from '@apollo/client'
import { useQuery, useMutation } from '@apollo/client/react'
import { GET_PETS, ADD_PET, UPDATE_PET, DELETE_PET, ME } from './queries.js'
import Auth from './Auth.jsx'
import PetPages from './PetPages.jsx'
import PetFeed from './PetFeed.jsx'
import LiveActivity from './LiveActivity.jsx'
import { usePetSubscriptions } from './usePetSubscriptions.js'

export default function App() {
  usePetSubscriptions()
  const { data, loading, error } = useQuery(GET_PETS)
  const { data: meData } = useQuery(ME)
  const me = meData?.me
  const [addPet, { error: addError }] = useMutation(ADD_PET, {
    update(cache, { data }) {
      cache.modify({
        fields: {
          pets(existing = [], { readField }) {
            if (existing.some(ref => readField('id', ref) === data.addPet.id)) return existing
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
    },
    refetchQueries: ['GetPetsPage', 'GetPetsConnection'],
  })
  const [updatePet, { error: updateError }] = useMutation(UPDATE_PET)
  const [deletePet, { error: deleteError }] = useMutation(DELETE_PET, {
    update(cache, _result, { variables }) {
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
    refetchQueries: ['GetPetsPage', 'GetPetsConnection'],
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
            createdBy: { __typename: 'User', id: me.id },
          },
        },
      })
      setName('')
    } catch {
    }
  }

  const handleRename = async (id, newName) => {
    try {
      await updatePet({ variables: { id, name: newName } })
    } catch {
    }
  }

  const handleDelete = async (id) => {
    try {
      await deletePet({
        variables: { id },
        optimisticResponse: { deletePet: true },
      })
    } catch {
    }
  }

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
      <h2>Live activity</h2>
      <LiveActivity />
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
