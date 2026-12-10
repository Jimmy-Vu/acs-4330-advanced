import bcrypt from 'bcryptjs'
import { GraphQLError } from 'graphql'
import { withFilter } from 'graphql-subscriptions'
import { signToken, requireAuth, requireRole, requireOwnerOrAdmin } from './auth.js'
import { pubsub, PET_ADDED, PET_DELETED } from './pubsub.js'

// Cursors are opaque to clients: today they hold a pet's _id, but that can change later
const encodeCursor = (id) => Buffer.from(String(id)).toString('base64')
const decodeCursor = (cursor) => Buffer.from(cursor, 'base64').toString('utf8')

// Note: Mongoose queries are lazy "thenables" and Mongoose 9 refuses to run one
// twice. Apollo Server 5 and graphql-js each call .then() on a resolver's return
// value, so queries are finished with .exec(), which returns a real Promise.
const resolvers = {
  Query: {
    me: (_, __, { user, User }) => (user ? User.findById(user.userId).exec() : null),
    pets: (_, __, { Pet }) => Pet.find().exec(),

    petsPage: async (_, { limit, offset }, { Pet }) => {
      const safeLimit = Math.min(Math.max(limit, 1), 50) // between 1 and 50
      const safeOffset = Math.max(offset, 0)
      const [items, total] = await Promise.all([
        Pet.find().sort({ name: 1, _id: 1 }).skip(safeOffset).limit(safeLimit).exec(),
        Pet.countDocuments().exec(),
      ])
      return { items, total, hasMore: safeOffset + items.length < total }
    },

    petsConnection: async (_, { first, after, species }, { Pet }) => {
      const limit = Math.min(Math.max(first, 1), 50)
      const filter = {}
      if (species) filter.species = species
      if (after) filter._id = { $gt: decodeCursor(after) }

      // Ask for one extra to find out if there's a next page
      const docs = await Pet.find(filter).sort({ _id: 1 }).limit(limit + 1).exec()
      const hasNextPage = docs.length > limit
      const pets = docs.slice(0, limit)

      const edges = pets.map(pet => ({ node: pet, cursor: encodeCursor(pet.id) }))

      return {
        edges,
        pageInfo: {
          hasNextPage,
          endCursor: edges.length ? edges[edges.length - 1].cursor : null,
        },
      }
    },

    pet: (_, { id }, { Pet }) => Pet.findById(id).exec(),
    shelters: (_, __, { Shelter }) => Shelter.find().exec(),
    shelter: (_, { id }, { Shelter }) => Shelter.findById(id).exec(),
  },
  Mutation: {
    register: async (_, { email, password }, { User }) => {
      if (password.length < 8) {
        throw new GraphQLError('Password must be at least 8 characters', {
          extensions: { code: 'BAD_USER_INPUT' },
        })
      }
      const existing = await User.findOne({ email })
      if (existing) {
        throw new GraphQLError('Email already in use', {
          extensions: { code: 'BAD_USER_INPUT' },
        })
      }
      const passwordHash = await bcrypt.hash(password, 10)
      const user = await User.create({ email, passwordHash })
      return { token: signToken(user), user }
    },

    login: async (_, { email, password }, { User }) => {
      const user = await User.findOne({ email })
      const valid = user && (await bcrypt.compare(password, user.passwordHash))
      if (!valid) {
        throw new GraphQLError('Invalid email or password', {
          extensions: { code: 'UNAUTHENTICATED' },
        })
      }
      return { token: signToken(user), user }
    },

    addPet: async (_, args, context) => {
      const user = requireAuth(context)
      const pet = await context.Pet.create({ ...args, createdBy: user.userId })
      // The payload key must match the subscription field name
      pubsub.publish(PET_ADDED, { petAdded: pet })
      return pet
    },

    updatePet: async (_, { id, ...fields }, context) => {
      const pet = await context.Pet.findById(id)
      if (!pet) return null
      requireOwnerOrAdmin(context, pet)
      pet.set(fields)
      return pet.save()
    },

    deletePet: async (_, { id }, context) => {
      const pet = await context.Pet.findById(id)
      if (!pet) return false
      requireOwnerOrAdmin(context, pet)
      await pet.deleteOne()
      pubsub.publish(PET_DELETED, { petDeleted: id })
      return true
    },

    addShelter: (_, args, context) => {
      requireRole(context, 'admin')
      return context.Shelter.create(args)
    },
  },
  Subscription: {
    petAdded: {
      // With a species argument, only pets of that species are sent
      subscribe: withFilter(
        () => pubsub.asyncIterableIterator(PET_ADDED),
        (payload, variables) => !variables.species || payload.petAdded.species === variables.species
      ),
    },
    petDeleted: {
      subscribe: () => pubsub.asyncIterableIterator(PET_DELETED),
    },
  },
  Pet: {
    shelter: (pet, _, { Shelter }) => {
      if (!pet.shelterId) return null
      return Shelter.findById(pet.shelterId).exec()
    },
    createdBy: (pet, _, { User }) => (pet.createdBy ? User.findById(pet.createdBy).exec() : null),
  },
  Shelter: {
    pets: (shelter, _, { Pet }) => Pet.find({ shelterId: shelter.id }).exec(),
  },
}

export default resolvers
