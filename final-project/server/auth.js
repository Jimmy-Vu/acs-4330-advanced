import jwt from 'jsonwebtoken'
import { GraphQLError } from 'graphql'

export function signToken(user) {
  return jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' })
}

export function getUserFromToken(authHeader = '') {
  const token = authHeader.replace('Bearer ', '')
  if (!token) return null
  try {
    return jwt.verify(token, process.env.JWT_SECRET)
  } catch {
    return null
  }
}

export function requireAuth(context) {
  if (!context.user) {
    throw new GraphQLError('You must be logged in', {
      extensions: { code: 'UNAUTHENTICATED' },
    })
  }
  return context.user
}

export async function requireLanguageOwner(context, languageId) {
  const user = requireAuth(context)
  const language = await context.Language.findById(languageId).exec()
  if (!language) {
    throw new GraphQLError('Language not found', {
      extensions: { code: 'NOT_FOUND' },
    })
  }
  if (language.owner.toString() !== user.userId) {
    throw new GraphQLError('You can only change your own records', {
      extensions: { code: 'FORBIDDEN' },
    })
  }
  return language
}

export async function requireSessionOwner(context, sessionId) {
  requireAuth(context)
  const session = await context.StudySession.findById(sessionId).exec()
  if (!session) {
    throw new GraphQLError('Study session not found', {
      extensions: { code: 'NOT_FOUND' },
    })
  }
  await requireLanguageOwner(context, session.language)
  return session
}
