import { gql } from '@apollo/client'
import { useSubscription } from '@apollo/client/react'
import { PET_ADDED, PET_DELETED } from './queries.js'
import { evictPaginatedLists, REFETCH_PAGINATED } from './paginated.js'

const NEW_PET = gql`
  fragment LivePet on Pet {
    id
    name
    species
    createdBy {
      id
    }
  }
`
const PET_ID = gql`
  fragment LivePetId on Pet {
    id
  }
`

// Keeps the cache in sync with pets added or deleted in other windows
export function usePetSubscriptions() {
  useSubscription(PET_ADDED, {
    onData: ({ client, data }) => {
      const pet = data.data?.petAdded
      if (!pet) return
      const { cache } = client

      // Apollo has already written the event's Pet into the cache, so check the list itself.
      // If the pet is in it, this window added the pet and the mutation response came first.
      let isNew = false
      cache.modify({
        fields: {
          pets(existing = [], { readField }) {
            if (existing.some(ref => readField('id', ref) === pet.id)) return existing
            isNew = true
            return [...existing, cache.writeFragment({ data: pet, fragment: NEW_PET })]
          },
        },
      })
      if (!isNew) return

      // Page boundaries and cursors changed, so the paginated lists need fresh data
      evictPaginatedLists(cache)
      client.refetchQueries({ include: REFETCH_PAGINATED }).catch(() => {})
    },
  })

  useSubscription(PET_DELETED, {
    onData: ({ client, data }) => {
      const id = data.data?.petDeleted
      if (!id) return
      const { cache } = client
      const petId = cache.identify({ __typename: 'Pet', id })
      // Nothing to do if this window deleted the pet itself (it is already gone from the cache)
      if (!cache.readFragment({ id: petId, fragment: PET_ID })) return

      cache.modify({
        fields: {
          pets(existing = [], { readField }) {
            return existing.filter(ref => readField('id', ref) !== id)
          },
        },
      })
      cache.evict({ id: petId })
      evictPaginatedLists(cache)
      cache.gc()
      client.refetchQueries({ include: REFETCH_PAGINATED }).catch(() => {})
    },
  })
}
