import { gql } from '@apollo/client'
import { useSubscription } from '@apollo/client/react'
import { PET_ADDED, PET_DELETED } from './queries.js'

export function usePetSubscriptions() {
  useSubscription(PET_ADDED, {
    onData: ({ client, data }) => {
      const pet = data.data?.petAdded
      if (!pet) return
      client.cache.modify({
        fields: {
          pets(existing = [], { readField }) {
            if (existing.some(ref => readField('id', ref) === pet.id)) return existing
            const ref = client.cache.writeFragment({
              data: pet,
              fragment: gql`fragment LivePet on Pet { id name species createdBy { id } }`,
            })
            return [...existing, ref]
          },
        },
      })
    },
  })

  useSubscription(PET_DELETED, {
    onData: ({ client, data }) => {
      const id = data.data?.petDeleted
      if (!id) return
      client.cache.evict({ id: client.cache.identify({ __typename: 'Pet', id }) })
      client.cache.gc()
    },
  })
}
