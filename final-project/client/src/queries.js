import { gql } from '@apollo/client'

export const ME = gql`
  query Me {
    me {
      id
      email
    }
  }
`

export const LOGIN = gql`
  mutation Login($email: String!, $password: String!) {
    login(email: $email, password: $password) {
      token
      user {
        id
        email
      }
    }
  }
`

export const REGISTER = gql`
  mutation Register($email: String!, $password: String!) {
    register(email: $email, password: $password) {
      token
      user {
        id
        email
      }
    }
  }
`

export const GET_LANGUAGES = gql`
  query GetLanguages {
    languages {
      id
      name
      goalHours
    }
  }
`

export const ADD_LANGUAGE = gql`
  mutation AddLanguage($name: String!, $goalHours: Int!) {
    addLanguage(name: $name, goalHours: $goalHours) {
      id
      name
      goalHours
    }
  }
`

export const GET_STUDY_SESSIONS = gql`
  query GetStudySessions($limit: Int!, $offset: Int!) {
    studySessions(limit: $limit, offset: $offset) {
      total
      hasMore
      items {
        id
        duration
        activity
        date
        language {
          id
          name
        }
      }
    }
  }
`

export const ADD_STUDY_SESSION = gql`
  mutation AddStudySession($languageId: ID!, $duration: Int!, $activity: String!, $date: String!) {
    addStudySession(languageId: $languageId, duration: $duration, activity: $activity, date: $date) {
      id
      duration
      activity
      date
      language {
        id
        name
      }
    }
  }
`

export const UPDATE_STUDY_SESSION = gql`
  mutation UpdateStudySession($id: ID!, $duration: Int, $activity: String, $date: String) {
    updateStudySession(id: $id, duration: $duration, activity: $activity, date: $date) {
      id
      duration
      activity
      date
    }
  }
`

export const DELETE_STUDY_SESSION = gql`
  mutation DeleteStudySession($id: ID!) {
    deleteStudySession(id: $id)
  }
`
