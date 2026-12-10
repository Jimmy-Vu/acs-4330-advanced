import { PubSub } from 'graphql-subscriptions'

export const pubsub = new PubSub()

export const PET_ADDED = 'PET_ADDED'
export const PET_DELETED = 'PET_DELETED'
