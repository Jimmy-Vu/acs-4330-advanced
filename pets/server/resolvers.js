import bcrypt from 'bcryptjs'
import { GraphQLError } from 'graphql'
import { signToken, requireAuth, requireRole, requireOwnerOrAdmin } from './auth.js'

// Note: Mongoose queries are lazy "thenables" and Mongoose 9 refuses to run one
// twice. Apollo Server 5 and graphql-js each call .then() on a resolver's return
// value, so queries are finished with .exec(), which returns a real Promise.
const resolvers = {
  Query: {
    me: (_, __, { user, User }) => (user ? User.findById(user.userId).exec() : null),
    pets: (_, __, { Pet }) => Pet.find().exec(),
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

    addPet: (_, args, context) => {
      const user = requireAuth(context)
      return context.Pet.create({ ...args, createdBy: user.userId })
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
      return true
    },

    addShelter: (_, args, context) => {
      requireRole(context, 'admin')
      return context.Shelter.create(args)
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
