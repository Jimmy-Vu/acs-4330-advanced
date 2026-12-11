import bcrypt from 'bcryptjs'
import { GraphQLError } from 'graphql'
import {
  signToken,
  requireAuth,
  requireLanguageOwner,
  requireSessionOwner,
} from './auth.js'

const resolvers = {
  Query: {
    me: (_, __, { user, User }) => (user ? User.findById(user.userId).exec() : null),

    languages: (_, __, context) => {
      const user = requireAuth(context)
      return context.Language.find({ owner: user.userId }).sort({ _id: 1 }).exec()
    },

    language: (_, { id }, context) => {
      const user = requireAuth(context)
      return context.Language.findOne({ _id: id, owner: user.userId }).exec()
    },

    studySessions: async (_, { offset, limit }, context) => {
      const user = requireAuth(context)
      const languageIds = await context.Language.distinct('_id', { owner: user.userId }).exec()
      const filter = { language: { $in: languageIds } }
      const skip = Math.max(offset, 0)
      const [items, total] = await Promise.all([
        context.StudySession.find(filter)
          .sort({ date: -1, _id: -1 })
          .skip(skip)
          .limit(Math.min(Math.max(limit, 1), 50))
          .exec(),
        context.StudySession.countDocuments(filter).exec(),
      ])
      return { items, total, hasMore: skip + items.length < total }
    },

    studySession: async (_, { id }, context) => {
      const user = requireAuth(context)
      const session = await context.StudySession.findById(id).exec()
      if (!session) return null
      const language = await context.Language.findOne({ _id: session.language, owner: user.userId }).exec()
      return language ? session : null
    },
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

    addLanguage: (_, args, context) => {
      const user = requireAuth(context)
      return context.Language.create({ ...args, owner: user.userId })
    },

    addStudySession: async (_, { languageId, ...fields }, context) => {
      await requireLanguageOwner(context, languageId)
      return context.StudySession.create({ language: languageId, ...fields })
    },

    updateStudySession: async (_, { id, ...fields }, context) => {
      const session = await requireSessionOwner(context, id)
      session.set(fields)
      return session.save()
    },

    deleteStudySession: async (_, { id }, context) => {
      const session = await requireSessionOwner(context, id)
      await session.deleteOne()
      return true
    },
  },

  Language: {
    owner: (language, _, { User }) => User.findById(language.owner).exec(),
    sessions: (language, _, { StudySession }) =>
      StudySession.find({ language: language.id }).sort({ date: -1, _id: -1 }).exec(),
  },

  StudySession: {
    language: (session, _, { loaders }) => loaders.languageById.load(session.language.toString()),
    date: (session) => session.date.toISOString(),
  },
}

export default resolvers
