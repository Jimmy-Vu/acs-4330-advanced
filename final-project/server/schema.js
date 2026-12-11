const typeDefs = `#graphql
  type User {
    id: ID!
    email: String!
  }

  type Language {
    id: ID!
    name: String!
    goalHours: Int!
    owner: User!
    sessions: [StudySession!]!
  }

  type StudySession {
    id: ID!
    language: Language!
    duration: Int!
    activity: String!
    date: String!
  }

  type AuthPayload {
    token: String!
    user: User!
  }

  type StudySessionPage {
    items: [StudySession!]!
    total: Int!
    hasMore: Boolean!
  }

  type Query {
    me: User
    languages: [Language!]!
    language(id: ID!): Language
    studySessions(offset: Int = 0, limit: Int = 10): StudySessionPage!
    studySession(id: ID!): StudySession
  }

  type Mutation {
    register(email: String!, password: String!): AuthPayload!
    login(email: String!, password: String!): AuthPayload!
    addLanguage(name: String!, goalHours: Int!): Language!
    addStudySession(languageId: ID!, duration: Int!, activity: String!, date: String!): StudySession!
    updateStudySession(id: ID!, duration: Int, activity: String, date: String): StudySession!
    deleteStudySession(id: ID!): Boolean!
  }
`

export default typeDefs
